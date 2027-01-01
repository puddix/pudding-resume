import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { ShareSettingsModal } from './ShareSettingsModal';
import { ShareDropdown } from './ShareDropdown';
import { getShareSettings, updateShareSettings, type ShareSettings } from '../../api/share';

vi.mock('../../api/share', () => ({ getShareSettings: vi.fn(), updateShareSettings: vi.fn() }));
vi.mock('../common/Toast', () => ({ useToast: () => ({ showToast: vi.fn() }) }));

const share: ShareSettings = {
  id: 'share', resume_id: 'resume', share_token: 'token',
  permission: 'link_anyone', access_level: 'view', can_export: false, desensitized: false,
  expires_at: '2099-09-20T12:00:00Z',
};

function openSettings(state = share) {
  vi.mocked(updateShareSettings).mockResolvedValue({ share: state });
  render(<ShareSettingsModal shareState={state} onClose={vi.fn()} />);
}

function toggleMoreSettings() {
  fireEvent.click(screen.getByRole('button', { name: /更多设置/ }));
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('share dialog', () => {
  it('shows the QR code and permissions together and copies the resume URL', async () => {
    vi.mocked(getShareSettings).mockResolvedValue({ share });
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    try {
      render(<ShareDropdown resumeId="resume" />);
      fireEvent.click(screen.getByRole('button', { name: '分享' }));
      await screen.findByRole('dialog', { name: '分享简历' });
      expect(screen.getByTitle('分享二维码')).toBeTruthy();
      toggleMoreSettings();
      expect(screen.getByRole('switch', { name: '允许导出' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: '复制链接' }));
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/resume/resume`);
      expect(getShareSettings).toHaveBeenCalledTimes(1);
      expect(updateShareSettings).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps local resumes offline', () => {
    render(<ShareDropdown resumeId="local-resume" compact />);
    fireEvent.click(screen.getByRole('button', { name: '分享' }));
    expect(getShareSettings).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('share expiration', () => {
  it('preserves the deadline when only other permissions change', async () => {
    openSettings();
    toggleMoreSettings();
    fireEvent.click(screen.getByRole('switch', { name: '允许导出' }));
    fireEvent.click(screen.getByRole('button', { name: '保存设置' }));
    await waitFor(() => expect(updateShareSettings).toHaveBeenCalled());
    expect(vi.mocked(updateShareSettings).mock.calls[0][1]).toEqual({
      permission: 'link_anyone', access_level: 'view', can_export: true, desensitized: false,
    });
  });

  it('saves the selected duration for the server to calculate', async () => {
    openSettings();
    toggleMoreSettings();
    fireEvent.click(screen.getByRole('radio', { name: '7 天' }));
    expect(screen.getByRole('status').textContent).toContain('保存后开始计时');
    fireEvent.click(screen.getByRole('button', { name: '保存设置' }));
    await waitFor(() => expect(updateShareSettings).toHaveBeenCalledWith('resume', expect.objectContaining({ expiration_days: 7 })));
  });

  it('can remove an expired deadline', async () => {
    openSettings({ ...share, expires_at: '2020-01-01T00:00:00Z' });
    toggleMoreSettings();
    expect(screen.getByRole('status').textContent).toContain('访客无法访问');
    fireEvent.click(screen.getByRole('radio', { name: '永久有效' }));
    fireEvent.click(screen.getByRole('button', { name: '保存设置' }));
    await waitFor(() => expect(updateShareSettings).toHaveBeenCalledWith('resume', expect.objectContaining({ expiration_days: 0 })));
  });

  it('hides expiration for private resumes', () => {
    openSettings({ ...share, permission: 'self_only' });
    expect(screen.queryByRole('radiogroup', { name: '分享有效期' })).toBeNull();
  });

  it('keeps secondary settings collapsed until requested', () => {
    openSettings();
    expect(screen.getByRole('button', { name: /更多设置/ }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('radiogroup', { name: '分享有效期' })).toBeNull();
    toggleMoreSettings();
    fireEvent.click(screen.getByRole('radio', { name: '7 天' }));
    fireEvent.click(screen.getByRole('switch', { name: '允许导出' }));
    toggleMoreSettings();
    expect(screen.getByRole('button', { name: /更多设置.*7 天 · 未脱敏 · 允许导出/ })).toBeTruthy();
    toggleMoreSettings();
    expect(screen.getByRole<HTMLInputElement>('radio', { name: '7 天' }).checked).toBe(true);
  });
});
