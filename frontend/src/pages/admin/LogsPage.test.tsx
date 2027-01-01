import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { ToastProvider } from '../../components/common/Toast';
import { downloadAdminLogs, fetchAdminLogs } from '../../api/admin';
import type { AdminLogEntry } from '../../types/admin/logs';
import LogsPage from './LogsPage';

vi.mock('../../utils/modalScrollLock', () => ({ lockModalScroll: () => () => undefined }));
vi.mock('../../api/admin', () => ({
  fetchAdminLogs: vi.fn(),
  downloadAdminLogs: vi.fn(),
}));

const entry: AdminLogEntry = {
  id: 12, timestamp: '2026-03-04T23:13:25Z', source: 'http', level: 'warn', message: 'http_request',
  attributes: { method: 'GET', path: '/api/profile', status: 404 },
  raw: '{"msg":"http_request","method":"GET","path":"/api/profile","status":404}',
};
const snapshot = { entries: [entry], total: 12, dropped: 0, next_cursor: 12 };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('LogsPage', () => {
  it('animates to the latest log even when the list grows during the jump', async () => {
    vi.mocked(fetchAdminLogs).mockResolvedValue(snapshot);
    render(<ToastProvider><LogsPage /></ToastProvider>);
    const viewport = (await screen.findByRole('table')).querySelector('tbody')!;
    let height = 1200;
    Object.defineProperties(viewport, {
      scrollHeight: { get: () => height },
      clientHeight: { value: 200 },
    });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    let frame: FrameRequestCallback;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frame = callback;
      return 1;
    });
    vi.spyOn(performance, 'now').mockReturnValue(0);
    fireEvent.scroll(viewport);
    fireEvent.click(screen.getByRole('button', { name: '回到最新' }));
    act(() => frame(160));
    expect(viewport.scrollTop).toBeGreaterThan(0);
    expect(viewport.scrollTop).toBeLessThan(1000);
    fireEvent.scroll(viewport);
    expect(screen.queryByText('回到最新')).not.toBeInTheDocument();
    height += 100;
    act(() => frame(460));
    expect(viewport.scrollTop).toBe(1100);
  });

  it('shows the request summary and copies the original log line from the drawer', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchAdminLogs).mockResolvedValue(snapshot);
    render(<ToastProvider><LogsPage /></ToastProvider>);
    expect(await screen.findByRole('table')).toHaveTextContent('GET /api/profile · 404');
    await user.click(screen.getByRole('button', { name: '查看日志 #12' }));
    const drawer = within(screen.getByRole('dialog', { name: '日志详情' }));
    expect(drawer.getByText('status')).toBeInTheDocument();
    await user.click(drawer.getByRole('button', { name: '复制原始日志' }));
    expect(await navigator.clipboard.readText()).toBe(entry.raw);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: '原始日志' }));
    expect(screen.getByText(entry.raw!)).toBeInTheDocument();
    expect(fetchAdminLogs).toHaveBeenCalledTimes(1);
  });

  it('uses the same search and filters for history and downloads, and stops live polling', async () => {
    vi.useFakeTimers();
    vi.mocked(fetchAdminLogs).mockImplementation(async ({ after }) =>
      after ? { ...snapshot, entries: [] } : snapshot);
    const download = vi.mocked(downloadAdminLogs).mockResolvedValue(new Blob(['line']));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = () => 'blob:logs';
      static revokeObjectURL = vi.fn();
    });
    await act(async () => { render(<ToastProvider><LogsPage /></ToastProvider>); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2500); });
    expect(fetchAdminLogs).toHaveBeenLastCalledWith(expect.objectContaining({ after: 12 }));
    fireEvent.click(screen.getByRole('button', { name: '历史日志' }));
    fireEvent.click(screen.getByRole('button', { name: '日志来源' }));
    fireEvent.click(screen.getByRole('option', { name: 'HTTP' }));
    fireEvent.click(screen.getByRole('button', { name: '日志级别' }));
    fireEvent.click(screen.getByRole('option', { name: '警告' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ' /api/profile ' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    const params = { level: 'warn', source: 'http', query: '/api/profile' };
    expect(fetchAdminLogs).toHaveBeenLastCalledWith({ ...params, limit: 2000, after: undefined });
    const calls = vi.mocked(fetchAdminLogs).mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(fetchAdminLogs).toHaveBeenCalledTimes(calls);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '下载日志' })); });
    expect(download).toHaveBeenCalledWith(params);
    expect(click).toHaveBeenCalledOnce();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:logs');
  });
});
