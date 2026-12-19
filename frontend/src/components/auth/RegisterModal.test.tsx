import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  sendRegistrationCode: vi.fn(),
  verifyRegistrationCode: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    register: mocks.register,
    registrationEmailCodeEnabled: true,
    registrationConfigStatus: 'enabled',
    sendRegistrationCode: mocks.sendRegistrationCode,
    verifyRegistrationCode: mocks.verifyRegistrationCode,
  }),
}));

vi.mock('../common/Toast', () => ({
  useToast: () => ({ showToast: mocks.showToast }),
}));

import { RegisterModal } from './RegisterModal';
import { LoginModal } from './LoginModal';
import { finishAuthTransition } from './authTransition.test-utils';
import { ApiError } from '../../utils/api';

function fillRegistrationDetails(email = 'user@example.com') {
  fireEvent.change(document.querySelector('#register-username')!, { target: { value: '测试' } });
  fireEvent.change(document.querySelector('#register-email')!, { target: { value: email } });
  fireEvent.change(document.querySelector('#register-password')!, { target: { value: 'secret123' } });
  fireEvent.change(document.querySelector('#register-confirm-password')!, { target: { value: 'secret123' } });
}

describe('RegisterModal email verification', () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verifyRegistrationCode.mockResolvedValue({
      registration_ticket: 'ticket-123',
      expires_in: 600,
    });
    mocks.register.mockResolvedValue(undefined);
    mocks.sendRegistrationCode.mockResolvedValue({
      message: 'ok',
      retry_after: 60,
    });
  });

  it('does not expose the display name as a saved login username', () => {
    render(<RegisterModal open onClose={vi.fn()} onSwitchToLogin={vi.fn()} />);

    const usernameInput = document.querySelector<HTMLInputElement>('#register-username');

    expect(usernameInput?.getAttribute('type')).toBe('text');
    expect(usernameInput?.getAttribute('name')).toBe('nickname');
    expect(usernameInput?.getAttribute('autocomplete')).toBe('off');
  });

  it('renders the registration form in the centered auth shell', () => {
    render(<RegisterModal open onClose={vi.fn()} onSwitchToLogin={vi.fn()} />);

    expect(document.querySelector('.pudding-login-shell')).not.toBeNull();
    expect(document.querySelector('.pudding-register-panel form')).not.toBeNull();
  });

  it('reveals only the password field whose toggle was pressed', () => {
    render(<RegisterModal open onClose={vi.fn()} onSwitchToLogin={vi.fn()} />);
    const password = screen.getByLabelText('密码');
    const confirmation = screen.getByLabelText('确认密码');
    const [toggle] = screen.getAllByRole('button', { name: '显示密码' });
    expect(toggle.getAttribute('aria-controls')).toBe(password.id);
    fireEvent.click(toggle);
    expect(password.getAttribute('type')).toBe('text');
    expect(confirmation.getAttribute('type')).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: '隐藏密码' }));
    expect(password.getAttribute('type')).toBe('password');
  });

  it('removes the reserved document scrollbar gutter on fullscreen auth pages', () => {
    const { unmount } = render(
      <LoginModal open onClose={vi.fn()} onSwitchToRegister={vi.fn()} />,
    );

    expect(document.documentElement.classList.contains('modal-scroll-lock--no-gutter')).toBe(true);

    unmount();
    expect(document.documentElement.classList.contains('modal-scroll-lock--no-gutter')).toBe(false);
  });

  it('slides the login view left before switching to registration', () => {
    const onSwitchToRegister = vi.fn();
    render(<LoginModal open onClose={vi.fn()} onSwitchToRegister={onSwitchToRegister} />);

    const view = document.querySelector('.pudding-auth-content')!;
    fireEvent.click(screen.getByRole('button', { name: '立即注册' }));

    expect(view.classList.contains('is-exiting')).toBe(true);
    expect(onSwitchToRegister).not.toHaveBeenCalled();
    finishAuthTransition();
    expect(onSwitchToRegister).toHaveBeenCalledOnce();
  });

  it('slides the registration view left before switching to login', () => {
    const onSwitchToLogin = vi.fn();
    render(<RegisterModal open onClose={vi.fn()} onSwitchToLogin={onSwitchToLogin} />);

    const view = document.querySelector('.pudding-auth-content')!;
    fireEvent.click(screen.getByRole('button', { name: '立即登录' }));

    expect(view.classList.contains('is-exiting')).toBe(true);
    expect(onSwitchToLogin).not.toHaveBeenCalled();
    finishAuthTransition();
    expect(onSwitchToLogin).toHaveBeenCalledOnce();
  });

  it('reveals the email code field only after valid details are submitted', async () => {
    render(<RegisterModal open onClose={vi.fn()} onSwitchToLogin={vi.fn()} />);

    expect(document.querySelector('#register-code')).toBeNull();
    fillRegistrationDetails();
    fireEvent.click(screen.getByRole('button', { name: '注册' }));

    await waitFor(() => {
      expect(mocks.sendRegistrationCode).toHaveBeenCalledWith('user@example.com');
      expect(document.querySelector('.pudding-auth-content')?.classList.contains('is-exiting')).toBe(true);
    });
    expect(document.querySelector('#register-username')).not.toBeNull();
    expect(document.querySelector('#register-code')).toBeNull();

    finishAuthTransition();

    expect(document.querySelector('#register-username')).toBeNull();
    expect(document.querySelector('#register-email')).toBeNull();
    expect(document.querySelector('#register-password')).toBeNull();
    expect(document.querySelector('#register-confirm-password')).toBeNull();
    expect(document.querySelector('#register-code')?.getAttribute('placeholder')).toBe('请输入 6 位验证码');
    expect(document.activeElement).toBe(screen.getByLabelText('邮箱验证码'));
    expect(screen.getByText('验证码已发送至 user@example.com')).not.toBeNull();
    expect(screen.getByRole('button', { name: '验证并注册' })).not.toBeNull();
    expect(mocks.verifyRegistrationCode).not.toHaveBeenCalled();
    expect(mocks.register).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '返回修改注册信息' }));
    expect(document.querySelector('.pudding-auth-content')?.classList.contains('is-exiting')).toBe(true);
    expect(document.querySelector('#register-code')).not.toBeNull();
    finishAuthTransition();
    expect(document.querySelector('#register-email')).not.toBeNull();
    expect(document.querySelector('#register-code')).toBeNull();
    fireEvent.change(document.querySelector('#register-email')!, { target: { value: 'changed@example.com' } });
  });

  it('places login validation below the corresponding input', () => {
    render(<LoginModal open onClose={vi.fn()} onSwitchToRegister={vi.fn()} />);

    fireEvent.submit(document.querySelector('form')!);

    expect(document.querySelector('#login-email-error')?.textContent?.trim()).not.toBe('');
    expect(document.querySelector('#login-email')?.getAttribute('aria-invalid')).toBe('true');
    expect(document.querySelector('#login-password')).toBeNull();
    expect(document.querySelector('.pudding-login-error')?.classList.contains('is-visible')).toBe(false);

    fireEvent.change(document.querySelector('#login-email')!, { target: { value: 'user@example.com' } });
    fireEvent.submit(document.querySelector('form')!);
    finishAuthTransition();

    expect(document.querySelector('#login-email-error')?.textContent?.trim()).toBe('');
    expect(document.querySelector('#login-password-error')?.textContent?.trim()).toBe('');
    fireEvent.submit(document.querySelector('form')!);
    expect(document.querySelector('#login-password-error')?.textContent?.trim()).not.toBe('');
    expect(document.querySelector('#login-password')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('exchanges the code for a ticket before creating the account', async () => {
    const onClose = vi.fn();
    render(<RegisterModal open onClose={onClose} onSwitchToLogin={vi.fn()} />);

    fillRegistrationDetails();
    fireEvent.click(screen.getByRole('button', { name: '注册' }));

    await waitFor(() => {
      expect(document.querySelector('.pudding-auth-content')?.classList.contains('is-exiting')).toBe(true);
    });
    finishAuthTransition();
    expect(document.querySelector('#register-code')).not.toBeNull();
    fireEvent.change(document.querySelector('#register-code')!, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: '验证并注册' }));

    await waitFor(() => {
      expect(mocks.verifyRegistrationCode).toHaveBeenCalledWith('user@example.com', '123456');
      expect(mocks.register).toHaveBeenCalledWith({
        username: '测试',
        email: 'user@example.com',
        password: 'secret123',
        registration_ticket: 'ticket-123',
      });
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('sends an email code without a human-verification token', async () => {
    render(<RegisterModal open onClose={vi.fn()} onSwitchToLogin={vi.fn()} />);

    fillRegistrationDetails();
    fireEvent.click(screen.getByRole('button', { name: '注册' }));

    await waitFor(() => {
      expect(mocks.sendRegistrationCode).toHaveBeenCalledWith('user@example.com');
    });
  });

  it('shows an existing-email conflict below the email input without starting a countdown', async () => {
    mocks.sendRegistrationCode.mockRejectedValue(
      new ApiError('该邮箱已被注册', 409),
    );
    render(<RegisterModal open onClose={vi.fn()} onSwitchToLogin={vi.fn()} />);

    const emailInput = document.querySelector('#register-email')!;
    fillRegistrationDetails('existing@example.com');
    fireEvent.click(screen.getByRole('button', { name: '注册' }));

    await waitFor(() => {
      expect(document.querySelector('#register-email-error')?.textContent?.trim())
        .toBe('该邮箱已被注册');
    });
    expect(emailInput.getAttribute('aria-invalid')).toBe('true');
    expect(document.querySelector('#register-code')).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '注册' }).disabled).toBe(false);
    expect(mocks.showToast).toHaveBeenCalledWith('该邮箱已被注册', 'error');
  });

  it('stays on registration details and reports a permanent email delivery failure', async () => {
    mocks.sendRegistrationCode.mockRejectedValue(
      new ApiError('验证码邮件发送失败，请稍后重试', 503),
    );
    render(<RegisterModal open onClose={vi.fn()} onSwitchToLogin={vi.fn()} />);

    fillRegistrationDetails();
    fireEvent.click(screen.getByRole('button', { name: '注册' }));

    await waitFor(() => {
      expect(mocks.showToast).toHaveBeenCalledWith('验证码邮件发送失败，请稍后重试', 'error');
    });
    expect(document.querySelector('#register-email')).not.toBeNull();
    expect(document.querySelector('#register-code')).toBeNull();
    expect(document.querySelector('.pudding-auth-content')?.classList.contains('is-exiting')).toBe(false);
    expect(screen.getByText('验证码邮件发送失败，请稍后重试')).not.toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '注册' }).disabled).toBe(false);
  });
});
