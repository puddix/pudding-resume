import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import '../../utils/i18n';

const authState = vi.hoisted(() => ({
  isLoggedIn: false,
  username: null as string | null,
  role: 'user',
  sessionLoading: false,
  avatarPending: false,
  profile: null as null | {
    avatar?: string;
    id?: string;
    pudding_balance?: number;
  },
  logout: vi.fn(),
}));

const toastMocks = vi.hoisted(() => ({
  showToast: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => authState,
}));

vi.mock('../common/Toast', () => ({
  useToast: () => toastMocks,
}));

vi.mock('../../api/pudding', () => ({
  fetchPuddingSummary: vi.fn().mockResolvedValue({ balance: 10, checked_in: false, awarded: 0, reset_in_ms: 60000 }),
  checkInPudding: vi.fn().mockResolvedValue({ balance: 11, checked_in: true, awarded: 1, reset_in_ms: 60000 }),
}));

vi.mock('../../api/notifications', () => ({
  fetchPublishedNotifications: vi.fn().mockResolvedValue([]),
  markNotificationsRead: vi.fn(async (ids: string[]) => ids),
}));

import { fetchPublishedNotifications, markNotificationsRead } from '../../api/notifications';
import { fetchPuddingSummary, type PuddingSummary } from '../../api/pudding';
import { NavbarAuth } from './NavbarAuth';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

function renderNavbar(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <NavbarAuth />
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('NavbarAuth', () => {
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  });

  beforeEach(() => {
    vi.mocked(fetchPuddingSummary).mockClear();
    authState.isLoggedIn = false;
    authState.username = null;
    authState.role = 'user';
    authState.sessionLoading = false;
    authState.avatarPending = false;
    authState.profile = null;
    authState.logout.mockReset();
    toastMocks.showToast.mockReset();
  });

  it('reserves the avatar position without exposing account actions during session restore', () => {
    authState.sessionLoading = true;
    const { container } = renderNavbar();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('only shows the unread dot inside the account panel and clears it after reading', async () => {
    authState.isLoggedIn = true;
    authState.username = 'Alex';
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
    vi.mocked(fetchPublishedNotifications).mockResolvedValueOnce([{
      id: 'n1', title: '系统通知', content: '更新内容', category: 'notice', status: 'published',
      created_at: '2026-12-01', updated_at: '2026-12-01', published_at: '2026-12-01',
    }]);
    await act(async () => { renderNavbar(); });
    expect(document.querySelector('.lucide-bell, .bg-rose-500')).toBeNull();
    const avatar = screen.getByRole('button', { name: 'Alex' });
    fireEvent.click(avatar);
    const center = screen.getByRole('button', { name: /通知中心.*1 条未读/ });
    expect(center.querySelector('.bg-rose-500')).not.toBeNull();
    expect(avatar.querySelector('.bg-rose-500')).toBeNull();
    fireEvent.click(center);
    expect(avatar.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('dialog', { name: '公告' }).getAttribute('aria-modal')).toBe('true');
    expect(markNotificationsRead).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /系统通知.*未读/ }));
    expect(markNotificationsRead).toHaveBeenCalledWith(['n1']);
    fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(avatar);
    expect(screen.getByRole('button', { name: '通知中心' })).toBeTruthy();
    expect(document.querySelector('.bg-rose-500')).toBeNull();
  });

  it('keeps the initial hidden through profile lookup, import and image loading', () => {
    authState.isLoggedIn = true;
    authState.username = 'alex';
    authState.avatarPending = true;
    const { rerender } = renderNavbar();
    const button = screen.getByRole('button', { name: 'alex' });
    const update = () => rerender(<MemoryRouter><NavbarAuth /></MemoryRouter>);
    expect(button.textContent).toBe('');
    authState.profile = {};
    update();
    expect(button.textContent).toBe('');
    authState.profile = { avatar: '/api/avatars/test.jpg' };
    authState.avatarPending = false;
    update();
    expect(button.textContent).toBe('');
    expect(button.getAttribute('aria-busy')).toBe('true');
    fireEvent.load(button.querySelector('img')!);
    expect(button.hasAttribute('aria-busy')).toBe(false);
    expect(button.textContent).toBe('');
  });

  it('shows the initial when no avatar is available after import', () => {
    authState.isLoggedIn = true;
    authState.username = 'alex';
    authState.profile = {};
    renderNavbar();
    expect(screen.getByRole('button', { name: 'alex' }).textContent).toBe('A');
  });

  it('shows the account avatar and falls back to the initial on error', () => {
    authState.isLoggedIn = true;
    authState.username = 'alex';
    authState.profile = {
      avatar: '/api/avatars/test.jpg',
    };
    renderNavbar();
    expect(screen.queryByRole('button', { name: '中控台' })).toBeNull();
    const button = screen.getByRole('button', { name: 'alex' });
    const image = button.querySelector('img')!;
    expect(image.src.endsWith('/api/avatars/test.jpg')).toBe(true);
    fireEvent.error(image);
    expect(button.textContent).toBe('A');
    fireEvent.click(button);
    expect(screen.queryByText('我的简历')).toBeNull();
    expect(screen.queryByText('剩余导出')).toBeNull();
  });

  it('shows only a login button when logged out', () => {
    renderNavbar();

    expect(screen.queryByRole('button', { name: /\u6ce8\u518c/ })).toBeNull();
    expect(screen.getByRole('button', { name: /\u767b\u5f55/ })).not.toBeNull();
    expect(document.querySelector('.lucide-bell, .lucide-chart-column')).toBeNull();
  });

  it('opens the localized login page when a logged-out user clicks the profile icon', () => {
    renderNavbar('/?from=home');

    fireEvent.click(screen.getByRole('button', { name: /\u767b\u5f55/ }));

    expect(screen.getByTestId('location').textContent).toBe('/login');
  });

  it('opens the profile from the account panel without exposing admin links', () => {
    authState.isLoggedIn = true;
    authState.username = 'Pudding';
    renderNavbar();
    fireEvent.click(screen.getByRole('button', { name: 'Pudding' }));
    expect(screen.queryByRole('link', { name: '后台管理' })).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: '个人中心' }));
    expect(screen.getByTestId('location').textContent).toBe('/profile');
  });

  it('prefetches check-in status and keeps it through a failed refresh until reset', async () => {
    vi.useFakeTimers();
    authState.isLoggedIn = true;
    authState.username = 'Alex';
    authState.profile = { id: 'alex', pudding_balance: 35 };
    vi.mocked(fetchPuddingSummary)
      .mockResolvedValueOnce({ balance: 35, checked_in: true, awarded: 0, reset_in_ms: 60000 })
      .mockRejectedValueOnce(new Error('offline'));
    await act(async () => { renderNavbar(); });
    const avatar = screen.getByRole('button', { name: 'Alex' });
    fireEvent.click(avatar);
    expect(screen.getByRole('button', { name: '今日已签到' })).toBeTruthy();
    fireEvent.click(avatar);
    vi.advanceTimersByTime(30000);
    await act(async () => { fireEvent.click(avatar); });
    expect(fetchPuddingSummary).toHaveBeenCalledTimes(2);
    expect(screen.getByText('35')).toBeTruthy();
    expect(screen.getByRole('button', { name: '今日已签到' })).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(31000); });
    expect(screen.getByRole('button', { name: '签到 +1' }).hasAttribute('disabled')).toBe(false);
  });

  it('shares a slow request across opens and ignores stale results after check-in', async () => {
    authState.isLoggedIn = true;
    authState.username = 'Alex';
    let resolve!: (summary: PuddingSummary) => void;
    const delaySummary = () => vi.mocked(fetchPuddingSummary).mockImplementationOnce(
      () => new Promise(done => { resolve = done; }),
    );
    const old = { balance: 10, checked_in: false, awarded: 0, reset_in_ms: 60000 };
    delaySummary();
    renderNavbar();
    const toggle = () => fireEvent.click(screen.getByRole('button', { name: 'Alex' }));
    toggle();
    toggle();
    toggle();
    expect(fetchPuddingSummary).toHaveBeenCalledTimes(1);
    await act(async () => resolve(old));
    toggle();
    toggle();
    expect(fetchPuddingSummary).toHaveBeenCalledTimes(1);
    toggle();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 30000);
    delaySummary();
    toggle();
    expect(fetchPuddingSummary).toHaveBeenCalledTimes(2);
    expect(screen.getByText('10')).toBeTruthy();
    const checkIn = screen.getByRole('button', { name: '签到 +1' });
    expect(checkIn.hasAttribute('disabled')).toBe(false);
    await act(async () => { fireEvent.click(checkIn); });
    await act(async () => resolve(old));
    toggle();
    toggle();
    expect(screen.getByText('11')).toBeTruthy();
    expect(screen.getByRole('button', { name: '今日已签到' }).hasAttribute('disabled')).toBe(true);
  });

  it('checks in from the avatar and links to the wallet', async () => {
    authState.isLoggedIn = true;
    authState.username = 'Alex';
    renderNavbar();
    fireEvent.click(screen.getByRole('button', { name: 'Alex' }));
    await screen.findByText('10');
    expect(screen.queryByText('充值')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '签到 +1' }));
    await screen.findByText('11');
    expect(screen.getByRole('button', { name: '今日已签到' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('link', { name: '额度明细' }));
    expect(screen.getByTestId('location').textContent).toBe('/profile?tab=redeem');
  });

  it('opens AI usage and admin from the avatar and dismisses on Escape or outside press', () => {
    authState.isLoggedIn = true;
    authState.role = 'admin';
    authState.username = 'Alex';
    renderNavbar();
    const toggle = () => fireEvent.click(screen.getByRole('button', { name: 'Alex' }));
    toggle();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Alex' }));
    toggle();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('link', { name: '后台管理' })).toBeNull();
    toggle();
    fireEvent.click(screen.getByRole('link', { name: 'AI 用量统计' }));
    expect(screen.getByTestId('location').textContent).toBe('/ai-usage');
    toggle();
    fireEvent.click(screen.getByRole('link', { name: '后台管理' }));
    expect(screen.getByTestId('location').textContent).toBe('/admin');
  });

  it('requires confirmation before signing out from the avatar', async () => {
    authState.isLoggedIn = true;
    authState.username = 'Alex';
    renderNavbar('/templates');
    fireEvent.click(screen.getByRole('button', { name: 'Alex' }));
    fireEvent.click(screen.getByRole('button', { name: '退出登录' }));
    expect(authState.logout).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '确定退出' })); });
    expect(authState.logout).toHaveBeenCalledTimes(1);
    expect(toastMocks.showToast).toHaveBeenCalledWith('已退出登录', 'info');
    expect(screen.getByTestId('location').textContent).toBe('/');
  });

});
