import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { uploadAvatar } from '../../api/resumes';
import { checkInPudding } from '../../api/pudding';
import { fetchUserActivity } from '../../api/usage';
import { api } from '../../utils/api';
import { ConfirmProvider } from '../../components/common/ConfirmModal';
import { ToastProvider } from '../../components/common/Toast';
import ProfilePage from '../ProfilePage';

const profile = {
  id: 'alice',
  username: 'Pudding',
  email: 'pudding@example.com',
  created_at: '2026-06-21 21:30',
  last_login_at: '',
  avatar: '',
  used_resumes: 171,
  max_resumes: 10,
  export_count: 100,
  pudding_balance: 0,
};

const auth = {
  isLoggedIn: true,
  registrationConfigStatus: 'disabled',
  githubEnabled: false,
  passkeyEnabled: false,
  sessionLoading: false,
  profileLoading: false,
  profile,
  logout: vi.fn(),
  setProfile: vi.fn(),
};

vi.mock('../../context/AuthContext', () => ({
  useAuth() {
    const [isLoggedIn, setIsLoggedIn] = useState(true);
    return {
      ...auth,
      isLoggedIn: auth.isLoggedIn && isLoggedIn,
      async logout() {
        await auth.logout();
        setIsLoggedIn(false);
      },
    };
  },
}));
vi.mock('../../api/resumes', () => ({ uploadAvatar: vi.fn() }));
vi.mock('../../api/usage', () => ({ fetchUserActivity: vi.fn() }));

function RouteProbe() {
  const navigate = useNavigate();
  const { search } = useLocation();
  return <button data-testid="route" onClick={() => navigate(-1)}>{search}</button>;
}

function renderProfile(overrides: Partial<typeof profile> = {}, initial = '/profile') {
  vi.stubGlobal('CSS', { supports: () => true });
  auth.profile = { ...profile, ...overrides };
  const view = () => (
    <MemoryRouter initialEntries={[initial]}>
      <RouteProbe />
      <ToastProvider>
        <ConfirmProvider>
          <Routes>
            <Route path="/" element={<p>首页</p>} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/login" element={<p>登录页面</p>} />
          </Routes>
        </ConfirmProvider>
      </ToastProvider>
    </MemoryRouter>
  );
  const { rerender } = render(view());
  return () => rerender(view());
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  auth.isLoggedIn = true;
  auth.registrationConfigStatus = 'disabled';
  auth.githubEnabled = false;
  auth.passkeyEnabled = false;
  auth.sessionLoading = false;
  vi.spyOn(api, 'get').mockResolvedValue({ balance: 0 });
  vi.mocked(fetchUserActivity).mockResolvedValue({ heatmap: [], total_edits: 0, active_days: 0 });
});

describe('ProfilePage', () => {
  it('redirects guests with a login prompt', async () => {
    auth.isLoggedIn = false;
    renderProfile();
    await screen.findByText('首页');
    expect(screen.getByText('请先登录')).toBeInTheDocument();
  });

  it('returns home without a login prompt when the account menu signs out', async () => {
    const rerender = renderProfile({}, '/profile?tab=redeem');
    auth.isLoggedIn = false;
    rerender();
    await screen.findByText('首页');
    expect(screen.queryByText('请先登录')).toBeNull();
  });

  it.each(['/profile', '/profile?tab=security'])('keeps one loading state until bindings are ready on %s', async path => {
    auth.githubEnabled = true;
    auth.passkeyEnabled = true;
    let resolve!: (data: unknown) => void;
    const pending = new Promise(done => { resolve = done; });
    vi.mocked(api.get).mockImplementation(url => url === '/api/user/identities' ? pending : Promise.resolve({ balance: 0 }));
    renderProfile({}, path);
    expect(screen.getByRole('status')).toHaveTextContent('加载中');
    expect(screen.queryByRole('tablist')).toBeNull();
    await act(async () => resolve({
      identities: [{ id: 'gh', provider: 'github', label: 'alice' }],
      passkeys: [{ id: 'key', name: 'Laptop', created_at: '2026-12-30T00:00:00Z' }],
    }));
    const panel = within(screen.getByRole('tabpanel'));
    expect(panel.getByText('@alice')).toBeVisible();
    expect(panel.getByText(path.includes('security') ? 'Laptop' : '通行密钥 · 1 个')).toBeVisible();
  });

  it('does not show an incomplete overview while public settings are pending', () => {
    auth.registrationConfigStatus = 'loading';
    renderProfile();
    expect(screen.getByRole('status')).toHaveTextContent('加载中');
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(api.get).not.toHaveBeenCalledWith('/api/user/identities');
  });

  it('shows the wallet even while public settings are pending', () => {
    auth.registrationConfigStatus = 'loading';
    renderProfile({}, '/profile?tab=redeem');
    expect(screen.getByRole('tab', { name: '布丁钱包' })).toHaveAttribute('aria-selected', 'true');
  });

  it('releases the loader and allows retry when bindings fail', async () => {
    auth.githubEnabled = true;
    vi.mocked(api.get).mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ identities: [], passkeys: [] });
    renderProfile({}, '/profile?tab=security');
    await userEvent.click(await screen.findByRole('button', { name: '重试' }));
    expect(await screen.findByRole('button', { name: '绑定 GitHub' })).toBeVisible();
  });


  it('shows GitHub binding without avatar controls and verifies unlinking', async () => {
    auth.githubEnabled = true;
    vi.mocked(api.get).mockResolvedValue({
      identities: [{ id: 'github-id', provider: 'github', label: 'alice', avatar_url: '/legacy-avatar.png' }], passkeys: [],
    });
    const user = userEvent.setup();
    renderProfile();
    await user.click(await screen.findByRole('button', { name: '@alice' }));
    expect(screen.getByRole('tab', { name: '安全设置' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('已绑定')).toBeVisible();
    expect(screen.queryByText('添加通行密钥')).toBeNull();
    const panel = screen.getByRole('tabpanel', { name: '安全设置' });
    expect(within(panel).getByText('@alice')).toBeVisible();
    expect(panel.querySelector('img')).toBeNull();
    expect(within(panel).queryByRole('button', { name: '使用 GitHub 头像' })).toBeNull();
    const del = vi.spyOn(api, 'del').mockResolvedValue({});
    await user.click(screen.getByRole('button', { name: '解除绑定' }));
    expect(del).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('当前密码'), 'correct');
    await user.click(screen.getByRole('button', { name: '确认移除' }));
    expect(del).toHaveBeenCalledWith('/api/user/identities/github-id', { password: 'correct' });
  });

  it('shows failed passkey removal in the top toast and keeps verification open', async () => {
    auth.passkeyEnabled = true;
    vi.mocked(api.get).mockResolvedValue({
      identities: [], passkeys: [{ id: 'key-id', name: 'Laptop', created_at: '2026-12-30T00:00:00Z' }],
    });
    vi.spyOn(api, 'del').mockRejectedValue(new Error('verification failed'));
    const user = userEvent.setup();
    renderProfile({}, '/profile?tab=security');
    await user.click(await screen.findByRole('button', { name: '移除' }));
    await user.type(screen.getByLabelText('当前密码'), 'wrong');
    await user.click(screen.getByRole('button', { name: '确认移除' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-type', 'error');
    expect(alert).toHaveTextContent('移除失败');
    expect(screen.getByRole('main')).not.toContainElement(alert);
    expect(screen.getByRole('button', { name: '确认移除' })).toBeEnabled();
  });

  it('renames a passkey from the overview shortcut without enabling GitHub', async () => {
    auth.passkeyEnabled = true;
    const key = { id: 'key-id', name: 'Laptop', created_at: '2026-12-30T00:00:00Z' };
    vi.mocked(api.get).mockResolvedValue({ identities: [], passkeys: [key] });
    const put = vi.spyOn(api, 'put').mockResolvedValue({});
    const user = userEvent.setup();
    renderProfile();
    expect(screen.queryByText('绑定 GitHub')).toBeNull();
    await user.click(await screen.findByRole('button', { name: '通行密钥 · 1 个' }));
    await user.click(screen.getByRole('button', { name: '重命名' }));
    const draft = screen.getByLabelText('通行密钥名称');
    expect(draft).toHaveFocus();
    expect(draft).toHaveValue('Laptop');
    expect(screen.queryByRole('button', { name: '重命名' })).toBeNull();
    await user.keyboard('Draft{Escape}');
    expect(screen.getByText('Laptop')).toBeVisible();
    expect(put).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '重命名' }));
    const input = screen.getByLabelText('通行密钥名称');
    await user.clear(input);
    await user.type(input, 'Desktop');
    vi.mocked(api.get).mockResolvedValue({ identities: [], passkeys: [{ ...key, name: 'Desktop' }] });
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(put).toHaveBeenCalledWith('/api/user/passkeys/key-id', { name: 'Desktop' });
    expect(await screen.findByText('Desktop')).toBeVisible();
  });

  it('keeps the loader in the main content while restoring the session', () => {
    auth.sessionLoading = true;
    renderProfile();
    expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent('加载中');
  });

  it('shows actual usage and caps the progress bar when over quota', async () => {
    renderProfile();
    expect(screen.getByText('171')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '简历额度' })).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('已使用 171 / 10 份')).toBeInTheDocument();
    expect(screen.getByText('剩余 0 份')).toBeInTheDocument();
    expect(screen.queryByText('不限')).toBeNull();
    expect(screen.queryByText('AI 额度')).toBeNull();
    expect(screen.getByText('剩余布丁').nextElementSibling).toHaveTextContent(/^0$/);
    expect(screen.queryByText('AI 用量趋势')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '查看详情' })).not.toBeInTheDocument();
  });

  it('delays the activity tooltip on hover and shows it immediately on focus', async () => {
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    vi.mocked(fetchUserActivity).mockResolvedValue({
      heatmap: [{ date: todayKey, edit_count: 3, edit_count_estimated: true }],
      total_edits: 3,
      active_days: 1,
    });
    renderProfile();

    expect(await screen.findByText('近一年修改 3 次 · 活跃 1 天')).toBeInTheDocument();
    expect(screen.getByText('标记为估算的数据来自旧版编辑时长统计，每次保存按约 1 分钟折算。')).toBeInTheDocument();
    const cell = screen.getByRole('img', { name: new RegExp(todayKey) });
    vi.useFakeTimers();
    fireEvent.mouseEnter(cell);
    act(() => { vi.advanceTimersByTime(299); });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    fireEvent.mouseLeave(cell);
    act(() => { vi.advanceTimersByTime(300); });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.mouseEnter(cell);
    act(() => { vi.advanceTimersByTime(300); });
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('修改 3 次');
    expect(tooltip).not.toHaveTextContent('估算数据');
    fireEvent.mouseLeave(cell);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    fireEvent.focus(cell);
    expect(screen.getByRole('tooltip')).toHaveTextContent('修改 3 次');
    expect(fetchUserActivity).toHaveBeenCalledTimes(1);
  });

  it('refreshes Pudding after check-in and keeps unlimited resumes separate', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ balance: 999 }).mockResolvedValue({ balance: 1000 });
    vi.spyOn(api, 'post').mockResolvedValue({ balance: 1000, checked_in: true, awarded: 1 });
    renderProfile({ max_resumes: 0, pudding_balance: 998 });
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByText('不限')).toBeVisible();
    const balance = screen.getByText('剩余布丁').nextElementSibling;
    expect(balance).toHaveTextContent(/^998$/);
    expect(balance).toContainElement(await screen.findByText('999'));
    await act(async () => { await checkInPudding(); });
    expect(balance).toContainElement(await screen.findByText('1,000'));
  });

  it('refreshes the open wallet and its history when the avatar check-in completes', async () => {
    const initial = { wallet: { balance: 10, frozen: 0 }, prices: {}, entries: [], official: false };
    vi.spyOn(api, 'get').mockResolvedValueOnce(initial).mockResolvedValue({
      ...initial, wallet: { balance: 11, frozen: 0 },
      entries: [{ id: 'a', feature: 'checkin', amount: 1, status: 'completed', created_at: '2026-12-23T07:30:00Z' }],
    });
    vi.spyOn(api, 'post').mockResolvedValue({ balance: 11, checked_in: true, awarded: 1 });
    renderProfile({}, '/profile?tab=redeem');
    const panel = within(screen.getByRole('tabpanel', { name: '布丁钱包' }));
    expect(panel.queryByRole('checkbox')).not.toBeInTheDocument();
    const history = within(panel.getByRole('region', { name: '布丁收支明细' }));
    expect(await history.findByText('暂无收支记录')).toBeVisible();
    expect(panel.queryByText('文本润色')).not.toBeInTheDocument();
    await act(async () => { await checkInPudding(); });
    expect(history.getByText('每日签到')).toBeVisible();
    expect(history.getByText('+1')).toBeVisible();
  });

  it('shows earnings and spending in one paginated card below the balance', async () => {
    const user = userEvent.setup();
    const base = { wallet: { balance: 12, frozen: 0 }, prices: {}, official: true };
    const entry = { id: 'a', status: 'completed', created_at: '2026-12-23T07:30:00Z' };
    const get = vi.spyOn(api, 'get')
      .mockResolvedValueOnce({ ...base, more: true, entries: [
        { ...entry, feature: 'polish', amount: -1 },
        { ...entry, id: 'b', feature: 'grant', amount: 3 },
        { ...entry, id: 'c', feature: 'ats', amount: -3, status: 'refunded' },
      ] })
      .mockResolvedValueOnce({ ...base, entries: [{ ...entry, feature: 'welcome', amount: 10 }] });
    renderProfile({}, '/profile?tab=redeem');
    const card = screen.getByRole('region', { name: '布丁收支明细' });
    const history = within(card);
    expect(await history.findByText('文本润色')).toBeVisible();
    expect(history.getByText('-1')).toHaveClass('text-red-600', 'dark:text-red-400');
    expect(history.getByText('+3')).toHaveClass('text-emerald-700');
    expect(history.getByText('已退还')).toBeVisible();
    expect(history.getByText('0')).not.toHaveClass('text-red-600');
    await user.click(history.getByText('下一页'));
    expect(await history.findByText('+10')).toBeVisible();
    expect(get).toHaveBeenCalledWith('/api/user/pudding?page=2');
    expect(history.queryByText('文本润色')).toBeNull();
  });

  it('restores the wallet from a direct URL and follows tab history', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      wallet: { balance: 11, frozen: 0 }, prices: {}, entries: [], official: false,
    });
    const user = userEvent.setup();
    renderProfile({}, '/profile?tab=redeem');
    expect(screen.getByRole('tab', { name: '布丁钱包', selected: true })).toBeVisible();
    await screen.findByText('布丁钱包');
    await user.click(screen.getByRole('tab', { name: '安全设置' }));
    expect(screen.getByTestId('route')).toHaveTextContent('?tab=security');
    await user.click(screen.getByTestId('route'));
    expect(screen.getByRole('tab', { name: '布丁钱包', selected: true })).toBeVisible();
    await user.click(screen.getByRole('tab', { name: '账号概览' }));
    expect(screen.getByTestId('route')).toHaveTextContent('?tab=overview');
  });

  it('opens profile editing and switches to the inline password form using the keyboard', async () => {
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole('button', { name: '编辑个人信息' }));
    expect(screen.getByLabelText('用户名')).toHaveValue(profile.username);
    await user.click(screen.getByRole('button', { name: '取消' }));
    const overview = screen.getByRole('tab', { name: '账号概览', selected: true });
    await user.click(overview);
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: '安全设置', selected: true })).toHaveFocus();
    expect(document.documentElement).not.toHaveClass('modal-scroll-lock');
    const form = screen.getByRole('form', { name: '修改密码' });
    const oldPassword = within(form).getByLabelText('原密码');
    await user.type(oldPassword, 'sample');
    await user.click(within(form).getAllByRole('button', { name: '显示密码' })[0]);
    expect(oldPassword).toHaveAttribute('type', 'text');
    await user.click(overview);
    await user.click(screen.getByRole('tab', { name: '安全设置' }));
    expect(screen.getByLabelText('原密码')).toHaveValue('');
    expect(screen.getByLabelText('原密码')).toHaveAttribute('type', 'password');
  });

  it('validates the inline form, handles errors and prompts for login after success', async () => {
    const put = vi.spyOn(api, 'put').mockRejectedValueOnce(new Error('原密码错误')).mockResolvedValueOnce({});
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole('tab', { name: '安全设置' }));
    const submit = screen.getByRole('button', { name: '修改密码' });
    await user.click(submit);
    expect(screen.getByRole('alert')).toHaveTextContent('请输入原密码');
    await user.type(screen.getByLabelText('原密码'), 'before');
    await user.type(screen.getByLabelText('新密码'), 'after');
    await user.click(submit);
    expect(screen.getByRole('alert')).toHaveTextContent('新密码长度不能少于 6 位');
    await user.type(screen.getByLabelText('新密码'), '1');
    await user.click(submit);
    expect(screen.getByRole('alert')).toHaveTextContent('两次输入的新密码不一致');
    expect(put).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('确认新密码'), 'after1');
    await user.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent('原密码错误');
    expect(auth.logout).not.toHaveBeenCalled();
    await user.click(submit);
    expect(put).toHaveBeenCalledWith('/api/user/password', { old_password: 'before', new_password: 'after1' });
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('登录页面')).toBeVisible();
    expect(screen.getByText('密码已修改，请重新登录')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('allows retrying the same avatar after a failed upload and releases each preview', async () => {
    const user = userEvent.setup();
    const revoke = vi.fn();
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = () => 'blob:preview';
      static revokeObjectURL = revoke;
    });
    vi.mocked(uploadAvatar)
      .mockRejectedValueOnce(new Error('上传失败'))
      .mockResolvedValueOnce({ avatar_url: '/avatar.png' });
    renderProfile();
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['image'], 'avatar.png', { type: 'image/png' });
    await user.upload(input, file);
    expect(await screen.findByRole('alert')).toHaveTextContent('上传失败');
    expect(screen.getByRole('button', { name: '上传头像' })).toBeEnabled();
    await user.upload(input, file);
    expect(auth.setProfile).toHaveBeenCalledWith({ ...profile, avatar: '/avatar.png' });
    expect(revoke).toHaveBeenCalledTimes(2);
  });

  it('offers deactivation instead of logout and requires the current password', async () => {
    const deactivate = vi.spyOn(api, 'del').mockResolvedValue({});
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole('tab', { name: '安全设置' }));
    expect(screen.queryByRole('button', { name: '退出登录' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '注销账号' }));
    const modal = screen.getByRole('dialog', { name: '注销账号' });
    await user.click(screen.getByRole('button', { name: '确认注销' }));
    expect(screen.getByText('请输入当前密码确认注销')).toBeInTheDocument();
    expect(auth.logout).not.toHaveBeenCalled();
    expect(deactivate).not.toHaveBeenCalled();
    await user.type(within(modal).getByLabelText('原密码'), 'sample');
    await user.click(within(modal).getByRole('button', { name: '确认注销' }));
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(deactivate).toHaveBeenCalledWith('/api/user/account', { password: 'sample' });
    expect(await screen.findByText('首页')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
