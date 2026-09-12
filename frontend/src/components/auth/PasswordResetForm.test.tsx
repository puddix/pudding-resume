import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
const mocks = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('../../utils/api', async (original) => ({ ...await original<object>(), api: { post: mocks.post } }));
import { PasswordResetForm } from './PasswordResetForm';

describe('password reset', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());
  it('prefills email, sends a code, validates confirmation and submits a new password', async () => {
    mocks.post.mockResolvedValue({ retry_after: 60, reset_ticket: 'reset-proof' });
    const success = vi.fn();
    render(<PasswordResetForm email="user@example.com" onBack={vi.fn()} onSuccess={success} />);
    fireEvent.click(screen.getByRole('button', { name: '获取验证码' }));
    await waitFor(() => expect(screen.getByLabelText('邮箱验证码')).toBeTruthy());
    expect(mocks.post).toHaveBeenCalledWith('/api/auth/password-reset/code', { email: 'user@example.com' });
    expect((screen.getByRole('button', { name: '60 秒后重试' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('邮箱验证码'), { target: { value: '123456' } });
    expect(screen.queryByLabelText('新密码')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    await waitFor(() => expect(screen.getByLabelText('新密码')).toBeTruthy());
    expect(mocks.post).toHaveBeenLastCalledWith('/api/auth/password-reset/verify', { email: 'user@example.com', code: '123456' });
    expect(screen.queryByLabelText('邮箱验证码')).toBeNull();
    fireEvent.change(screen.getByLabelText('新密码'), { target: { value: 'new-secret' } });
    fireEvent.change(screen.getByLabelText('确认新密码'), { target: { value: 'different' } });
    fireEvent.submit(document.querySelector('form')!);
    expect(screen.getByRole('alert').textContent).toBe('两次输入的密码不一致');
    expect(mocks.post).toHaveBeenCalledTimes(2);
    fireEvent.change(screen.getByLabelText('确认新密码'), { target: { value: 'new-secret' } });
    fireEvent.submit(document.querySelector('form')!);
    await waitFor(() => expect(success).toHaveBeenCalledWith('user@example.com'));
    expect(mocks.post).toHaveBeenLastCalledWith('/api/auth/password-reset', { email: 'user@example.com', reset_ticket: 'reset-proof', new_password: 'new-secret' });
  });
  it('keeps the form retryable when delivery is unavailable', async () => {
    mocks.post.mockRejectedValue(new Error('密码找回服务暂不可用，请联系管理员'));
    render(<PasswordResetForm email="user@example.com" onBack={vi.fn()} onSuccess={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '获取验证码' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('暂不可用'));
    expect(screen.queryByLabelText('新密码')).toBeNull();
    expect((screen.getByRole('button', { name: '获取验证码' }) as HTMLButtonElement).disabled).toBe(false);
  });
  it('stays on email verification when the server rejects the code', async () => {
    mocks.post.mockResolvedValueOnce({ retry_after: 60 }).mockRejectedValueOnce(new Error('验证码错误或已过期'));
    render(<PasswordResetForm email="user@example.com" onBack={vi.fn()} onSuccess={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '获取验证码' }));
    await waitFor(() => expect(screen.getByLabelText('邮箱验证码')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('邮箱验证码'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('验证码错误'));
    expect(screen.queryByLabelText('新密码')).toBeNull();
    expect((screen.getByRole('button', { name: '下一步' }) as HTMLButtonElement).disabled).toBe(false);
  });
});
