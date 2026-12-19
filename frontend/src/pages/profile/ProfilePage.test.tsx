import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { uploadAvatar } from '../../api/resumes';
import { fetchAIUsage, type AIUsageResponse } from '../../api/usage';
import { api } from '../../utils/api';
import { ConfirmProvider } from '../../components/common/ConfirmModal';
import { ToastProvider } from '../../components/common/Toast';
import ProfilePage from '../ProfilePage';

const profile = {
  username: 'Pudding',
  email: 'pudding@example.com',
  created_at: '2026-06-21 21:30',
  last_login_at: '',
  avatar: '',
  used_resumes: 171,
  max_resumes: 10,
  export_count: 100,
  daily_limit_tokens: 0,
  monthly_limit_tokens: 0,
};

const auth = {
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
      isLoggedIn,
      async logout() {
        await auth.logout();
        setIsLoggedIn(false);
      },
    };
  },
}));
vi.mock('../../api/usage', () => ({ fetchAIUsage: vi.fn(async () => ({ heatmap: [] })) }));
vi.mock('../../api/resumes', () => ({ uploadAvatar: vi.fn() }));
vi.mock('../../components/common/FloatingHeader', () => ({ FloatingHeader: () => null }));

function renderProfile(overrides: Partial<typeof profile> = {}) {
  vi.stubGlobal('CSS', { supports: () => true });
  auth.profile = { ...profile, ...overrides };
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <ToastProvider>
        <ConfirmProvider>
          <Routes>
            <Route path="/" element={<p>首页</p>} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/login" element={<p>登录页面</p>} />
          </Routes>
        </ConfirmProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('ProfilePage', () => {
  it('shows actual usage and caps the progress bar when over quota', async () => {
    renderProfile();
    expect(await screen.findByText('这段时间暂无 Token 消耗', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText('171')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '简历额度' })).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('已使用 171 / 10 份')).toBeInTheDocument();
    expect(screen.getByText('剩余 0 份')).toBeInTheDocument();
    expect(screen.getByText('不限')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '查看详情' })).toHaveAttribute('href', '/ai-usage');
  });

  it('distinguishes the daily and monthly limits and hides progress for unlimited resumes', async () => {
    renderProfile({ max_resumes: 0, daily_limit_tokens: 200000, monthly_limit_tokens: 10000000 });
    await screen.findByText('这段时间暂无 Token 消耗');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByText('每日 Token 上限').nextElementSibling).toHaveTextContent('200,000');
    expect(screen.getByText('每月 Token 上限').nextElementSibling).toHaveTextContent('10,000,000');
  });

  it('shows seven calendar days across month boundaries and can expand the range', async () => {
    vi.setSystemTime(new Date(2026, 2, 2, 12));
    vi.stubGlobal('ResizeObserver', class {
      constructor(private callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback([{ target, contentRect: new DOMRect(0, 0, 400, 190) } as ResizeObserverEntry], this);
      }
      unobserve() {}
      disconnect() {}
    });
    vi.mocked(fetchAIUsage).mockResolvedValueOnce({ heatmap: [
      { date: '2026-02-23', total_tokens: 500, request_count: 1 },
      { date: '2026-02-24', total_tokens: 1000, request_count: 1 },
      { date: '2026-03-02', total_tokens: 400, request_count: 2 },
    ] } as AIUsageResponse);
    const user = userEvent.setup();
    renderProfile();
    const range = await screen.findByRole('button', { name: 'AI 用量趋势统计时段' });
    expect(range).toHaveTextContent('近 7 天');
    expect(screen.getByText('1,400')).toBeInTheDocument();
    await user.click(range);
    await user.click(screen.getByRole('option', { name: '近 14 天' }));
    expect(screen.getByText('1,900')).toBeInTheDocument();
    expect(fetchAIUsage).toHaveBeenCalledTimes(1);
  });

  it('keeps profile details available and retries a failed usage request', async () => {
    vi.mocked(fetchAIUsage).mockRejectedValueOnce(new Error('offline'));
    const user = userEvent.setup();
    renderProfile();
    expect(await screen.findByRole('alert')).toHaveTextContent('用量信息加载失败');
    expect(screen.getByText(profile.email)).toBeVisible();
    await user.click(screen.getByRole('button', { name: '重新加载' }));
    expect(await screen.findByText('这段时间暂无 Token 消耗')).toBeInTheDocument();
    expect(fetchAIUsage).toHaveBeenCalledTimes(2);
  });

  it('opens profile editing and switches to the inline password form using the keyboard', async () => {
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole('button', { name: '编辑个人信息' }));
    expect(screen.getByLabelText('用户名')).toHaveValue(profile.username);
    await user.click(screen.getByRole('button', { name: '取消' }));
    const overview = screen.getByRole('tab', { name: '账号概览', selected: true });
    await user.click(overview);
    await user.keyboard('{ArrowRight}');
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
    expect(fetchAIUsage).toHaveBeenCalledTimes(1);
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

  it('requires confirmation for logout and a password for deactivation', async () => {
    const deactivate = vi.spyOn(api, 'del').mockResolvedValue({});
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole('tab', { name: '安全设置' }));
    await user.click(screen.getByRole('button', { name: '退出登录' }));
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(auth.logout).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '注销账号' }));
    const modal = screen.getByRole('dialog', { name: '注销账号' });
    await user.click(screen.getByRole('button', { name: '确认注销' }));
    expect(screen.getByText('请输入当前密码确认注销')).toBeInTheDocument();
    expect(auth.logout).not.toHaveBeenCalled();
    expect(deactivate).not.toHaveBeenCalled();
    await user.type(within(modal).getByLabelText('原密码'), 'sample');
    await user.click(within(modal).getByRole('button', { name: '确认注销' }));
    expect(deactivate).toHaveBeenCalledWith('/api/user/account', { password: 'sample' });
    expect(await screen.findByText('首页')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows only the logout confirmation after an intentional sign out', async () => {
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole('tab', { name: '安全设置' }));
    await user.click(screen.getByRole('button', { name: '退出登录' }));
    await user.click(screen.getByRole('button', { name: '确定退出' }));
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('首页')).toBeVisible();
    expect(screen.getByText('已退出登录')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
