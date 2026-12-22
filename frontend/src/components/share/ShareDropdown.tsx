import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getShareSettings,
  updateShareSettings,
  type ShareSettings,
} from '../../api/share';
import { useToast } from '../common/Toast';
import { ShareSettingsModal } from './ShareSettingsModal.js';

interface ShareDropdownProps {
  resumeId: string | null;
  compact?: boolean;
}

export function ShareDropdown({ resumeId, compact = false }: ShareDropdownProps) {
  return <ShareButton key={resumeId} resumeId={resumeId} compact={compact} />;
}

function ShareButton({ resumeId, compact }: ShareDropdownProps) {
  const [shareState, setShareState] = useState<ShareSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();
  const { t } = useTranslation('resume');

  const handleOpenShare = async () => {
    if (!resumeId || loading) return;
    if (resumeId.startsWith('local-')) {
      showToast(t('share.localResumeCannotShare'), 'info');
      return;
    }

    setLoading(true);
    try {
      const { share } = await getShareSettings(resumeId);
      setShareState(share ?? (await updateShareSettings(resumeId, {
        permission: 'self_only',
        access_level: 'view',
        desensitized: false,
      })).share);
    } catch {
      showToast(t('share.createFailed'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative inline-flex">
      <button
        type="button"
        onClick={handleOpenShare}
        disabled={!resumeId}
        aria-disabled={!resumeId || loading}
        aria-busy={loading}
        aria-haspopup="dialog"
        data-open={shareState ? 'true' : undefined}
        aria-label={t('share.title')}
        className={[
          'share-dropdown-trigger editor-action-button editor-action-button--secondary',
          loading ? 'cursor-progress' : '',
          compact ? 'editor-action-button--compact' : '',
        ].join(' ')}
      >
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
          />
        </svg>
        {!compact && (
          <span className="editor-action-button__label-with-chevron">
            <span>{t('share.title')}</span>
            <svg
              className="editor-action-button__chevron"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </span>
        )}
      </button>

      {shareState && (
        <ShareSettingsModal
          shareState={shareState}
          onClose={() => setShareState(null)}
        />
      )}
    </div>
  );
}
