import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import type { UserProfile } from '../../types/auth';
import { DeactivateAccountModal } from './DeactivateAccountModal';
import { EditProfileModal } from './EditProfileModal';

vi.mock('../../components/common/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

const profile = {
  id: 'user-1',
  username: 'Pudding',
  email: 'pudding@example.com',
} as UserProfile;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove('modal-scroll-lock');
  document.documentElement.classList.remove('modal-scroll-lock--no-gutter');
  document.documentElement.style.removeProperty('--modal-scrollbar-width');
  document.documentElement.style.removeProperty('--modal-scroll-gutter-background');
  document.body.style.overflow = '';
  document.body.style.paddingRight = '';
});

describe('profile modals', () => {
  it('lets the user focus the username field after opening the edit profile modal', async () => {
    const user = userEvent.setup();
    render(<EditProfileModal open onClose={vi.fn()} profile={profile} onProfileUpdate={vi.fn()} />);

    const usernameInput = screen.getByDisplayValue(profile.username);
    expect(document.activeElement).not.toBe(usernameInput);

    await user.click(usernameInput);
    expect(document.activeElement).toBe(usernameInput);
  });

  it('validates the username when saving from the footer', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<EditProfileModal open onClose={onClose} profile={profile} onProfileUpdate={vi.fn()} />);
    await user.clear(screen.getByDisplayValue(profile.username));
    await user.click(screen.getByRole('button', { name: '保存修改' }));
    expect(screen.getByRole('alert')).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the stable root gutter with a matching backdrop for the edit profile modal', () => {
    vi.stubGlobal('CSS', { supports: () => true });
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(992);

    render(<EditProfileModal open onClose={vi.fn()} profile={profile} onProfileUpdate={vi.fn()} />);

    expect(document.documentElement.classList.contains('modal-scroll-lock')).toBe(true);
    expect(document.documentElement.classList.contains('modal-scroll-lock--no-gutter')).toBe(false);
    expect(document.body.style.paddingRight).toBe('');
    expect(document.documentElement.style.getPropertyValue('--modal-scroll-gutter-background')).toContain('rgb(2 6 23) 35%');
  });

  it('keeps the stable root gutter for the deactivate account modal', () => {
    vi.stubGlobal('CSS', { supports: () => true });
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(992);

    render(
      <DeactivateAccountModal
        open
        onClose={vi.fn()}
        onDeactivated={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(document.documentElement.classList.contains('modal-scroll-lock')).toBe(true);
    expect(document.documentElement.classList.contains('modal-scroll-lock--no-gutter')).toBe(false);
    expect(document.body.style.paddingRight).toBe('');
    expect(document.documentElement.style.getPropertyValue('--modal-scroll-gutter-background')).toContain('rgb(2 6 23) 35%');
  });
});
