import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import '../../utils/i18n';

const authState = vi.hoisted(() => ({
  isLoggedIn: false,
  username: null as string | null,
  role: 'user',
  sessionLoading: false,
  profile: null as null | {
    avatar?: string;
    max_resumes: number;
    used_resumes: number;
    export_count: number;
    daily_limit_tokens: number;
    monthly_limit_tokens: number;
  },
  profileLoading: false,
  logout: vi.fn(),
  refreshProfile: vi.fn(),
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

vi.mock('../../api/notifications', () => ({
  fetchPublishedNotifications: vi.fn().mockResolvedValue([]),
  markNotificationsRead: vi.fn(async (ids: string[]) => ids),
}));

import { fetchPublishedNotifications, markNotificationsRead } from '../../api/notifications';
import { NavbarAuth } from './NavbarAuth';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
}

function renderNavbar(
  initialEntry = '/',
  settingsShortcut?: { label: string; onClick: () => void },
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <NavbarAuth settingsShortcut={settingsShortcut} />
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
    authState.isLoggedIn = false;
    authState.username = null;
    authState.role = 'user';
    authState.sessionLoading = false;
    authState.profile = null;
    authState.profileLoading = false;
    authState.logout.mockReset();
    authState.refreshProfile.mockReset();
    toastMocks.showToast.mockReset();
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

  it('shows the account avatar and falls back to the initial on error', () => {
    authState.isLoggedIn = true;
    authState.username = 'alex';
    authState.profile = {
      avatar: '/api/avatars/test.jpg',
      max_resumes: 10,
      used_resumes: 0,
      export_count: 0,
      daily_limit_tokens: 0,
      monthly_limit_tokens: 0,
    };
    renderNavbar();
    const button = screen.getByRole('button', { name: 'alex' });
    const image = button.querySelector('img')!;
    expect(image.src.endsWith('/api/avatars/test.jpg')).toBe(true);
    fireEvent.error(image);
    expect(button.textContent).toBe('A');
    fireEvent.click(button);
    expect(screen.queryByText('我的简历')).toBeNull();
    expect(screen.queryByText('剩余导出')).toBeNull();
  });

  it('shows icon navigation instead of login and register buttons when logged out', () => {
    renderNavbar();

    expect(screen.queryByRole('button', { name: /\u6ce8\u518c/ })).toBeNull();
    expect(screen.getByRole('button', { name: /\u767b\u5f55/ })).not.toBeNull();
    expect(document.querySelector('svg.lucide-chart-column')).not.toBeNull();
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
    expect(screen.getByTestId('location').textContent).toBe('/');
  });

  it('shows a hint and opens login without rendering the usage page when logged out', () => {
    renderNavbar('/');

    fireEvent.click(screen.getByRole('button', { name: /\u7528\u91cf\u4fe1\u606f/ }));

    expect(toastMocks.showToast).toHaveBeenCalledWith('\u672a\u767b\u5f55\uff0c\u8bf7\u5148\u767b\u5f55', 'info');
    expect(screen.getByTestId('location').textContent).toBe('/login');
  });

  it('opens AI usage after the mobile menu closes and marks the active page', () => {
    vi.useFakeTimers();
    authState.isLoggedIn = true;
    renderNavbar();

    const trigger = screen.getByRole('button', { name: '中控台' });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('menuitem', { name: 'AI 用量统计' }));
    expect(screen.getByTestId('location').textContent).toBe('/');

    act(() => vi.advanceTimersByTime(500));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByTestId('location').textContent).toBe('/ai-usage');

    fireEvent.click(trigger);
    expect(screen.getByRole('menuitem', { name: 'AI 用量统计' }).getAttribute('aria-current')).toBe('page');
  });

  it('prompts for login when a logged-out user selects AI usage in the mobile menu', () => {
    vi.useFakeTimers();
    renderNavbar();

    fireEvent.click(screen.getByRole('button', { name: '中控台' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'AI 用量统计' }));
    act(() => vi.advanceTimersByTime(500));

    expect(toastMocks.showToast).toHaveBeenCalledWith('未登录，请先登录', 'info');
    expect(screen.getByTestId('location').textContent).toBe('/login');
  });

  it('uses the three-piece control-center glyph and exposes its open state', () => {
    renderNavbar();

    const trigger = screen.getByRole('button', { name: '\u4e2d\u63a7\u53f0' });
    const glyph = trigger.querySelector('.control-center-glyph');

    expect(glyph?.querySelectorAll('.control-center-glyph__block')).toHaveLength(3);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(trigger);

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(glyph?.getAttribute('data-open')).toBe('true');
    const menu = screen.getByRole('menu', { name: '\u4e2d\u63a7\u53f0' });
    expect(menu).not.toBeNull();
    expect(menu.classList.contains('mobile-control-center__panel')).toBe(true);
    expect(screen.getByText('\u529f\u80fd')).not.toBeNull();
    expect(screen.getByText('\u9875\u9762')).not.toBeNull();
    expect(screen.getByRole('menuitem', { name: '\u6df1\u8272\u6a21\u5f0f' })).not.toBeNull();
    expect(screen.getByRole('menuitem', { name: '\u6211\u7684\u7b80\u5386' })).not.toBeNull();
    expect(screen.getByRole('menuitem', { name: '\u7b80\u5386\u6a21\u677f' })).not.toBeNull();
    expect(screen.getByRole('menuitem', { name: '\u8bbe\u7f6e' })).not.toBeNull();
  });

  it('shows profile usage metrics at the top of the mobile control center', () => {
    authState.isLoggedIn = true;
    authState.profile = {
      max_resumes: 10,
      used_resumes: 3,
      export_count: 18,
      daily_limit_tokens: 2_000,
      monthly_limit_tokens: 50_000,
    };
    renderNavbar();

    fireEvent.click(screen.getByRole('button', { name: '\u4e2d\u63a7\u53f0' }));

    const stats = screen.getByLabelText('\u8d26\u6237\u7528\u91cf');
    expect(stats.textContent).toContain('\u6211\u7684\u7b80\u53863');
    expect(stats.textContent).toContain('\u5269\u4f59\u540d\u989d7');
    expect(stats.textContent).toContain('\u5269\u4f59\u5bfc\u51fa18');
    expect(stats.textContent).toContain('AI \u989d\u5ea65\u4e07');
    expect(authState.refreshProfile).toHaveBeenCalledTimes(1);
  });

  it('finishes the sidebar exit animation before navigating to a selected page', () => {
    vi.useFakeTimers();
    renderNavbar('/');

    fireEvent.click(screen.getByRole('button', { name: '\u4e2d\u63a7\u53f0' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '\u6211\u7684\u7b80\u5386' }));

    expect(document.querySelector('.mobile-control-center')?.classList.contains('is-closing')).toBe(true);
    expect(screen.getByTestId('location').textContent).toBe('/');

    act(() => vi.advanceTimersByTime(499));
    expect(screen.getByTestId('location').textContent).toBe('/');

    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByTestId('location').textContent).toBe('/resumes');
    expect(screen.queryByRole('menu', { name: '\u4e2d\u63a7\u53f0' })).toBeNull();
  });

  it('finishes the exit animation before running the settings shortcut', () => {
    vi.useFakeTimers();
    const openSettings = vi.fn();
    renderNavbar('/resumes', { label: '\u8bbe\u7f6e', onClick: openSettings });

    fireEvent.click(screen.getByRole('button', { name: '\u4e2d\u63a7\u53f0' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '\u8bbe\u7f6e' }));

    expect(openSettings).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(499));
    expect(openSettings).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('location').textContent).toBe('/resumes');
  });
});
