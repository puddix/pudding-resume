import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../utils/i18n';
import { fetchAIUsage, type AIUsageResponse } from '../api/usage';
import { ToastProvider } from '../components/common/Toast';
import AIUsagePage from './AIUsagePage';

vi.mock('../api/usage', () => ({ fetchAIUsage: vi.fn() }));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ isLoggedIn: true, profileLoading: false }),
}));
vi.mock('../components/common/FloatingHeader', () => ({ FloatingHeader: () => null }));

const totals = {
  request_count: 0,
  prompt_tokens: 0,
  completion_tokens: 0,
  total_tokens: 0,
  reasoning_tokens: 0,
  cache_hit_tokens: 0,
  cache_miss_tokens: 0,
};

const usageResponse: AIUsageResponse = {
  today: totals,
  month: totals,
  total: { ...totals, request_count: 3 },
  limits: {
    daily_limit_tokens: 0,
    monthly_limit_tokens: 0,
    daily_remaining_tokens: null,
    monthly_remaining_tokens: null,
  },
  providers: [],
  models: [],
  recent: [],
  recent_total: 0,
  daily_trend: [],
  heatmap: [
    { date: '2026-02-23', total_tokens: 500, request_count: 1 },
    { date: '2026-02-24', total_tokens: 1000, request_count: 1 },
    { date: '2026-03-02', total_tokens: 400, request_count: 1 },
  ],
  month_label: '2026-03',
};

function renderUsagePage() {
  render(
    <MemoryRouter initialEntries={['/ai-usage']}>
      <ToastProvider>
        <Routes>
          <Route path="/ai-usage" element={<AIUsagePage />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 2, 2, 12));
  vi.stubGlobal('ResizeObserver', class {
    constructor(private callback: ResizeObserverCallback) {}
    observe(target: Element) {
      this.callback([{ target, contentRect: new DOMRect(0, 0, 400, 190) } as ResizeObserverEntry], this);
    }
    unobserve() {}
    disconnect() {}
  });
  vi.mocked(fetchAIUsage).mockResolvedValue(usageResponse);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('AIUsagePage', () => {
  it('shows the usage trend alongside detailed usage statistics', async () => {
    const user = userEvent.setup();
    renderUsagePage();

    const range = await screen.findByRole('button', { name: 'AI 用量趋势统计时段' }, { timeout: 5000 });
    expect(range).toHaveTextContent('近 7 天');
    expect(screen.getByText('1,400')).toBeInTheDocument();
    expect(screen.getByText('用量热力图')).toBeInTheDocument();

    await user.click(range);
    await user.click(screen.getByRole('option', { name: '近 14 天' }));
    expect(screen.getByText('1,900')).toBeInTheDocument();
    expect(fetchAIUsage).toHaveBeenCalledTimes(1);
  });
});
