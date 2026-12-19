import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { Users, Zap } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { AdminOverviewCard } from './adminStyles';
import { buildDashboardDays, dateTicks, formatTokens } from './dateChartUtils';
import { ModelRanking } from './ModelRanking';
import { TrendCard } from './TrendCard';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('dashboard overview', () => {
  it('reveals exact token values without changing user counts', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const user = userEvent.setup();
    render(<AdminOverviewCard title="数据概览" items={[
      { label: '总用户数', value: 1200, icon: Users, tone: 'blue' },
      { label: '今日 Token', value: 21843, icon: Zap, tone: 'amber', formatValue: formatTokens },
    ]} />);

    const toggle = screen.getByRole('switch', { name: '显示完整数值' });
    expect(screen.getByText('21.8K')).toBeInTheDocument();
    expect(screen.getByText('1,200')).toBeInTheDocument();
    await user.click(toggle);
    expect(toggle).toBeChecked();
    expect(screen.getByText('21,843')).toBeInTheDocument();
    expect(screen.getByText('1,200')).toBeInTheDocument();
    await user.keyboard(' ');
    expect(toggle).not.toBeChecked();
    expect(screen.getByText('21.8K')).toBeInTheDocument();
  });

  it('omits the switch when no number is abbreviated', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<AdminOverviewCard title="数据概览" items={[
      { label: '今日 Token', value: 0, icon: Zap, tone: 'amber', formatValue: formatTokens },
    ]} />);
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
  });
});

describe('dashboard trends', () => {
  const days = buildDashboardDays({
    daily_new_users: [
      { date: '2024-01-31', count: 99 },
      { date: '2024-02-01', count: 20 },
      { date: '2024-02-29', count: 4 },
      { date: '2024-03-01', count: 3 },
    ],
    daily_tokens: [{ date: '2024-02-18', tokens: 12000 }],
  }, new Date(2024, 2, 1));

  it('uses exactly 30 calendar days through today and aligns sparse data across leap day', () => {
    expect(days).toHaveLength(30);
    expect(days[0]).toEqual({ date: '2024-02-01', users: 20, tokens: 0 });
    expect(days[17]).toEqual({ date: '2024-02-18', users: 0, tokens: 12000 });
    expect(days[27]).toEqual({ date: '2024-02-28', users: 0, tokens: 0 });
    expect(days[28]).toEqual({ date: '2024-02-29', users: 4, tokens: 0 });
    expect(days[29]).toEqual({ date: '2024-03-01', users: 3, tokens: 0 });
    expect(dateTicks(days.slice(-7))).toEqual(['2024-02-24', '2024-02-26', '2024-02-28', '2024-03-01']);
  });

  it('updates totals and daily averages independently, including days without records', async () => {
    vi.stubGlobal('ResizeObserver', class {
      constructor(private callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback([{ target, contentRect: new DOMRect(0, 0, 400, 190) } as ResizeObserverEntry], this);
      }
      unobserve() {}
      disconnect() {}
    });
    const user = userEvent.setup();
    render(<><TrendCard days={days} metric="users" /><TrendCard days={days} metric="tokens" /></>);

    expect(screen.getByText('27')).toBeInTheDocument();
    expect(screen.getByText('0.9')).toBeInTheDocument();
    const users = screen.getByRole('button', { name: '新增用户统计时段' });
    const tokens = screen.getByRole('button', { name: 'Token 消耗统计时段' });
    await user.click(users);
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('近 30 天');
    await user.click(screen.getByRole('option', { name: '近 7 天' }));
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.queryByText('27')).not.toBeInTheDocument();
    expect(tokens).toHaveTextContent('近 30 天');
    await user.click(tokens);
    await user.keyboard('{ArrowUp}{Enter}');
    expect(screen.getByText('857')).toBeInTheDocument();
    await user.click(tokens);
    await user.click(screen.getByRole('option', { name: '近 7 天' }));
    expect(screen.getByText('这段时间暂无 Token 消耗')).toBeInTheDocument();
    expect(users).toHaveTextContent('近 7 天');
  });
});

describe('model ranking', () => {
  it('counts collapsed rows in shares and reorders the whole ranking by token usage', async () => {
    const items = [50, 20, 10, 10, 9, 1].map((count, index) => ({
      name: `model-${index}`, count, tokens: index === 5 ? 750 : 50,
    }));
    const user = userEvent.setup();
    render(<ModelRanking items={items} />);
    const rows = () => screen.getAllByRole('listitem');
    expect(rows()).toHaveLength(5);
    expect(within(rows()[0]).getByText('50.0%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Token 用量' }));
    expect(rows()[0]).toHaveTextContent('model-5');
    expect(rows()[0]).toHaveTextContent('75.0%');
    await user.click(screen.getByRole('button', { name: '查看全部 6 个模型' }));
    expect(rows()).toHaveLength(6);
    expect(rows()[0]).toHaveTextContent('75.0%');
    await user.click(screen.getByRole('button', { name: '收起' }));
    expect(rows()).toHaveLength(5);
    expect(items[0].name).toBe('model-0');
  });

  it('shows unavailable shares when all token counts are zero', async () => {
    const user = userEvent.setup();
    render(<ModelRanking items={[{ name: 'test', count: 1, tokens: 0 }]} />);
    await user.click(screen.getByRole('button', { name: 'Token 用量' }));
    expect(screen.getByRole('listitem')).toHaveTextContent('—');
  });
});
