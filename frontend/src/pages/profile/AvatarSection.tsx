import { useRef, useState, type ChangeEvent } from 'react';
import { Camera, Loader2, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../components/common/Toast';
import { uploadAvatar } from '../../api/resumes';
import type { UserProfile } from '../../types/auth';

const MAX_SIZE = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif'];

export function AvatarSection({
  profile,
  onAvatarUpdate,
}: {
  profile: UserProfile;
  onAvatarUpdate: (profile: UserProfile) => void;
}) {
  const { t } = useTranslation('auth');
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [failedUrl, setFailedUrl] = useState('');

  const { avatar } = profile;
  const avatarUrl = previewUrl || (avatar && !avatar.startsWith('http')
    ? `${import.meta.env.VITE_API_BASE || ''}${avatar}`
    : avatar);
  const label = avatar ? t('profile.changeAvatar') : t('profile.uploadAvatar');

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';

    if (file.size > MAX_SIZE) {
      showToast(t('profile.avatarSizeLimit', { size: (file.size / 1024 / 1024).toFixed(1) }), 'error');
      return;
    }
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!ALLOWED_TYPES.includes(file.type) && !ALLOWED_EXTENSIONS.includes(ext)) {
      showToast(t('profile.avatarFormatLimit'), 'error');
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await uploadAvatar(formData);
      setFailedUrl('');
      onAvatarUpdate({ ...profile, avatar: res.avatar_url });
      showToast(t('profile.avatarUploadSuccess'), 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : t('profile.uploadFailed'), 'error');
    } finally {
      setPreviewUrl('');
      URL.revokeObjectURL(url);
    }
  };

  return (
    <>
      <button
        type="button"
        className="profile-avatar"
        aria-label={label}
        aria-busy={!!previewUrl}
        title={t('profile.avatarHint')}
        onClick={() => fileInputRef.current?.click()}
        disabled={!!previewUrl}
      >
        {avatarUrl && avatarUrl !== failedUrl ? (
          <img
            src={avatarUrl}
            alt=""
            className="h-full w-full rounded-full object-cover"
            onError={() => setFailedUrl(avatarUrl)}
          />
        ) : (
          Array.from(profile.username.trim())[0]?.toUpperCase() || <UserRound size={30} aria-hidden />
        )}
        <span aria-hidden>
          {previewUrl ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
        </span>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_EXTENSIONS.join(',')}
        onChange={handleFileChange}
        className="hidden"
      />
    </>
  );
}
