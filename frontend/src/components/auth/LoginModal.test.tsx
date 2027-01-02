import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { readFileSync } from 'node:fs';
import { startGitHub } from '../../api/identity';

const mocks = vi.hoisted(() => ({ githubEnabled: false, passkeyEnabled: false, loginWithPasskey: vi.fn(), login: vi.fn(), showToast: vi.fn() }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => mocks }));
vi.mock('../../api/identity', () => ({ startGitHub: vi.fn() }));
vi.mock('../common/Toast', () => ({ useToast: () => ({ showToast: mocks.showToast }) }));
import { LoginModal } from './LoginModal';
import { finishAuthTransition } from './authTransition.test-utils';

function renderLogin() {
  return render(<LoginModal open onClose={vi.fn()} onSwitchToRegister={vi.fn()} />);
}

function next(email = 'user@example.com') {
  fireEvent.change(screen.getByLabelText('邮箱'), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: '下一步' }));
  if (document.querySelector('.pudding-auth-content.is-exiting')) {
    expect(screen.queryByLabelText('密码')).toBeNull();
    expect((screen.getByRole('button', { name: '下一步' }) as HTMLButtonElement).disabled).toBe(true);
    finishAuthTransition();
  }
}

describe('two-step login', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    cleanup();
    mocks.githubEnabled = false;
    mocks.passkeyEnabled = false;
  });

  it('keeps email available with only GitHub enabled', () => {
    mocks.githubEnabled = true;
    renderLogin();
    expect(screen.getByRole('button', { name: /GitHub/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /通行密钥/ })).toBeNull();
    next();
    expect(screen.getByLabelText('密码')).toBeTruthy();
  });

  it.each([/GitHub/, /通行密钥/])('keeps all login buttons stable while logging in with %s', async method => {
    mocks.githubEnabled = mocks.passkeyEnabled = true;
    const listStyles = readFileSync('src/styles/pages/admin-list.css', 'utf8');
    const authStyles = readFileSync('src/components/auth/login-experience.css', 'utf8');
    render(<style>{listStyles + authStyles}</style>);
    renderLogin();
    const button = screen.getByRole<HTMLButtonElement>('button', { name: '下一步' });
    const choices = [
      button,
      screen.getByRole<HTMLButtonElement>('button', { name: /GitHub/ }),
      screen.getByRole<HTMLButtonElement>('button', { name: /通行密钥/ }),
    ];
    const arrow = button.querySelector('svg');
    fireEvent.click(screen.getByRole('button', { name: method }));
    for (const choice of choices) {
      expect(choice.disabled).toBe(true);
      expect(getComputedStyle(choice).opacity).toBe('1');
    }
    expect(button.textContent).toBe('下一步');
    expect(button.querySelector('svg')).toBe(arrow);
    await waitFor(() => expect(button.disabled).toBe(false));
  });

  it.each([
    { method: /GitHub/, login: vi.mocked(startGitHub), message: 'GitHub 授权未完成，请重试' },
    { method: /通行密钥/, login: mocks.loginWithPasskey, message: '通行密钥操作未完成，请检查浏览器和设备支持后重试' },
  ])('shows only a top toast when $method fails', async ({ method, login, message }) => {
    mocks.githubEnabled = mocks.passkeyEnabled = true;
    login.mockRejectedValueOnce(new Error());
    renderLogin();
    fireEvent.click(screen.getByRole('button', { name: method }));
    await waitFor(() => expect(mocks.showToast).toHaveBeenCalledWith(message, 'error'));
    expect(mocks.showToast).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('starts a passkey login without an email when only passkeys are enabled', async () => {
    mocks.passkeyEnabled = true;
    renderLogin();
    expect(screen.queryByRole('button', { name: /GitHub/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /通行密钥/ }));
    await waitFor(() => expect(mocks.loginWithPasskey).toHaveBeenCalledOnce());
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it('offers language and theme controls without a logo, back button or Escape dismissal', () => {
    const onClose = vi.fn();
    render(<LoginModal open onClose={onClose} onSwitchToRegister={vi.fn()} />);
    expect(document.querySelector('.pudding-auth-bar img')).toBeNull();
    expect(screen.queryByRole('button', { name: '返回' })).toBeNull();
    expect(screen.getByRole('button', { name: '切换到深色模式' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('邮箱'), { target: { value: 'invalid' } });
    fireEvent.submit(document.querySelector('form')!);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByText('Invalid email format')).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toBe('invalid');
    fireEvent.click(screen.getByRole('button', { name: '中文' }));
    expect(screen.getByText('邮箱格式不正确')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('resets the password visibility when reopened', () => {
    const onClose = vi.fn();
    const view = render(<LoginModal open onClose={onClose} onSwitchToRegister={vi.fn()} />);
    next();
    fireEvent.click(screen.getByRole('button', { name: '显示密码' }));
    expect(screen.getByLabelText('密码').getAttribute('type')).toBe('text');
    view.rerender(<LoginModal open={false} onClose={onClose} onSwitchToRegister={vi.fn()} />);
    view.rerender(<LoginModal open onClose={onClose} onSwitchToRegister={vi.fn()} />);
    next();
    expect(screen.getByLabelText('密码').getAttribute('type')).toBe('password');
  });

  it('validates the email before revealing and focusing the password without calling login', () => {
    renderLogin();
    expect(document.activeElement).toBe(screen.getByLabelText('邮箱'));
    expect(screen.queryByLabelText('密码')).toBeNull();
    next('invalid');
    expect(screen.getByText('邮箱格式不正确')).toBeTruthy();
    expect(screen.queryByLabelText('密码')).toBeNull();
    next(' user@example.com ');
    expect(screen.getByText('请输入账号 user@example.com 的密码')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText('密码'));
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it('retains the email but clears the password when going back, and resets on reopening', () => {
    const view = renderLogin();
    next();
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    finishAuthTransition();
    expect((screen.getByLabelText('邮箱') as HTMLInputElement).value).toBe('user@example.com');
    expect(document.activeElement).toBe(screen.getByLabelText('邮箱'));
    next();
    expect((screen.getByLabelText('密码') as HTMLInputElement).value).toBe('');
    const card = document.querySelector('.pudding-auth-card');
    fireEvent.click(screen.getByRole('button', { name: '忘记密码？' }));
    expect(screen.queryByText('重置密码')).toBeNull();
    finishAuthTransition();
    expect(document.querySelector('.pudding-auth-card')).toBe(card);
    expect((screen.getByLabelText('邮箱') as HTMLInputElement).value).toBe('user@example.com');
    fireEvent.click(screen.getByRole('button', { name: '返回登录' }));
    finishAuthTransition();
    expect(document.activeElement).toBe(screen.getByLabelText('密码'));
    view.rerender(<LoginModal open={false} onClose={vi.fn()} onSwitchToRegister={vi.fn()} />);
    view.rerender(<LoginModal open onClose={vi.fn()} onSwitchToRegister={vi.fn()} />);
    expect(screen.queryByLabelText('密码')).toBeNull();
    expect((screen.getByLabelText('邮箱') as HTMLInputElement).value).toBe('');
  });

  it('submits only on the password step and allows retry after a server error', async () => {
    mocks.login.mockRejectedValue(new Error('邮箱或密码错误'));
    renderLogin();
    next();
    fireEvent.submit(document.querySelector('form')!);
    expect(mocks.login).not.toHaveBeenCalled();
    expect(screen.getByText('请输入密码', { selector: '.pudding-field-error' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'secret123' } });
    fireEvent.submit(document.querySelector('form')!);
    await waitFor(() => expect(mocks.showToast).toHaveBeenCalledWith('邮箱或密码错误', 'error'));
    expect(mocks.showToast).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(mocks.login).toHaveBeenCalledWith({ email: 'user@example.com', password: 'secret123' });
    expect((screen.getByRole('button', { name: '登录' }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    finishAuthTransition();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
