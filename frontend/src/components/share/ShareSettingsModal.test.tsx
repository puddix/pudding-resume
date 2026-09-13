import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { ShareSettingsModal } from './ShareSettingsModal';
import { updateShareSettings, type ShareSettings } from '../../api/share';

vi.mock('../../api/share', () => ({ updateShareSettings: vi.fn() }));
vi.mock('../common/Toast', () => ({ useToast: () => ({ showToast: vi.fn() }) }));

const share: ShareSettings = {
  id: 'share', resume_id: 'resume', share_token: 'token',
  permission: 'link_anyone', access_level: 'view', can_export: false, desensitized: false,
  expires_at: '2099-09-20T12:00:00Z',
};

function openSettings(state = share) {
  vi.mocked(updateShareSettings).mockResolvedValue({ share: state });
  render(<ShareSettingsModal open resumeId="resume" shareState={state} onClose={vi.fn()} onSaved={vi.fn()} />);
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('share expiration', () => {
  it('preserves the deadline when only other permissions change', async () => {
    openSettings();
    fireEvent.click(screen.getByRole('switch', { name: '允许导出' }));
    fireEvent.click(screen.getByRole('button', { name: '保存设置' }));
    await waitFor(() => expect(updateShareSettings).toHaveBeenCalled());
    expect(vi.mocked(updateShareSettings).mock.calls[0][1]).toEqual({
      permission: 'link_anyone', access_level: 'view', can_export: true, desensitized: false,
    });
  });

  it('saves the selected duration for the server to calculate', async () => {
    openSettings();
    fireEvent.click(screen.getByRole('radio', { name: '7 天' }));
    expect(screen.getByRole('status').textContent).toContain('保存后开始计时');
    fireEvent.click(screen.getByRole('button', { name: '保存设置' }));
    await waitFor(() => expect(updateShareSettings).toHaveBeenCalledWith('resume', expect.objectContaining({ expiration_days: 7 })));
  });

  it('can remove an expired deadline', async () => {
    openSettings({ ...share, expires_at: '2020-01-01T00:00:00Z' });
    expect(screen.getByRole('status').textContent).toContain('访客无法访问');
    fireEvent.click(screen.getByRole('radio', { name: '永久有效' }));
    fireEvent.click(screen.getByRole('button', { name: '保存设置' }));
    await waitFor(() => expect(updateShareSettings).toHaveBeenCalledWith('resume', expect.objectContaining({ expiration_days: 0 })));
  });

  it('hides expiration for private resumes', () => {
    openSettings({ ...share, permission: 'self_only' });
    expect(screen.queryByRole('radiogroup', { name: '分享有效期' })).toBeNull();
  });
});
