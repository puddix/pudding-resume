import { Folder, FolderOpen, HardDrive, Info, Loader2, Unlink } from 'lucide-react';
import { revokeDirectory } from '../../../utils/localStorage';
import { removeAllPreviewCaches } from '../../../utils/previewCache';
import { removeAllDiagnosisCaches } from '../../../hooks/useDiagnosis';
import { SettingsRow, SettingsSection } from '../SettingsSection';
import type { SettingsPreferences } from '../useSettingsPreferences';

export function StorageSection({ settings }: { settings: SettingsPreferences }) {
  const {
    t, localStoragePath, setLocalStoragePath, saveLocalStoragePreferences,
    handleSelectDirectory, selectingDir, fsApiAvailable, showToast,
  } = settings;

  const unlink = () => {
    setLocalStoragePath('');
    revokeDirectory();
    void saveLocalStoragePreferences('');
    removeAllPreviewCaches();
    removeAllDiagnosisCaches();
    showToast(t('localStorage.unlinked'), 'success');
  };

  return (
    <SettingsSection
      id="storage"
      icon={HardDrive}
      title={t('localStorage.title')}
      description={t('localStorage.locationDesc')}
      badge={!fsApiAvailable && <span className="admin-pill is-amber">{t('localStorage.unsupportedBadge')}</span>}
    >
      <SettingsRow
        icon={Folder}
        title={t('localStorage.folder')}
        description={localStoragePath
          ? <>{t('localStorage.selectedFolder')}<strong>{localStoragePath}</strong></>
          : t('localStorage.backupHint')}
      >
        <div className="settings-storage-actions">
          <button
            type="button"
            onClick={handleSelectDirectory}
            disabled={selectingDir || !fsApiAvailable}
            className="admin-list-control"
          >
            {selectingDir ? <Loader2 size={15} className="animate-spin" /> : <FolderOpen size={15} />}
            {t(selectingDir ? 'localStorage.selecting' : localStoragePath ? 'localStorage.changeFolder' : 'localStorage.selectFolder')}
          </button>
          {localStoragePath && (
            <button type="button" onClick={unlink} className="settings-unlink">
              <Unlink size={14} aria-hidden />{t('localStorage.unlink')}
            </button>
          )}
        </div>
      </SettingsRow>
      <p className="settings-hint">
        <Info size={15} aria-hidden />
        {t('localStorage.backupDescription')}
      </p>
    </SettingsSection>
  );
}
