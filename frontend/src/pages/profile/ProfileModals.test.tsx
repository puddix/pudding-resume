import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import type { UserProfile } from '../../types/auth';
import { ChangePasswordModal } from './ChangePasswordModal';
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

  it.each([
    ['edit profile', <EditProfileModal open onClose={vi.fn()} profile={profile} onProfileUpdate={vi.fn()} />],
    ['change password', <ChangePasswordModal open onClose={vi.fn()} />],
  ])('keeps the stable root gutter with a black backdrop for the %s modal', (_name, modal) => {
    vi.stubGlobal('CSS', { supports: () => true });
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(992);

    render(modal);

    expect(document.documentElement.classList.contains('modal-scroll-lock')).toBe(true);
    expect(document.documentElement.classList.contains('modal-scroll-lock--no-gutter')).toBe(false);
    expect(document.body.style.paddingRight).toBe('');
    expect(document.documentElement.style.getPropertyValue('--modal-scroll-gutter-background')).toContain('black 40%');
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
