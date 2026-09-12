import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';

const mocks = vi.hoisted(() => ({ login: vi.fn(), showToast: vi.fn() }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ login: mocks.login }) }));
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
  afterEach(() => cleanup());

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
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('邮箱或密码错误'));
    expect(mocks.login).toHaveBeenCalledWith({ email: 'user@example.com', password: 'secret123' });
    expect((screen.getByRole('button', { name: '登录' }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    finishAuthTransition();
    expect(screen.getByRole('alert').textContent?.trim()).toBe('');
  });
});
