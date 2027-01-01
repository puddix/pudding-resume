import { useEffect, useRef, useState, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Clock3, Copy, Download, Eye, EyeOff, Globe, Shield, X } from 'lucide-react';
import { updateShareSettings, type ShareSettings } from '../../api/share';
import { lockModalScroll } from '../../utils/modalScrollLock';
import { useToast } from '../common/Toast';

interface ShareSettingsModalProps {
  shareState: ShareSettings;
  onClose: () => void;
}

interface OptionCardProps {
  id: string;
  name: string;
  value: string;
  icon: ReactNode;
  title: string;
  description: string;
  selected: boolean;
  onChange: () => void;
}

function PermissionOptionCard({ id, name, value, icon, title, description, selected, onChange }: OptionCardProps) {
  return (
    <label htmlFor={id} className={`share-permission-option ${selected ? 'is-selected' : ''}`}>
      <input id={id} className="sr-only" type="radio" name={name} value={value} checked={selected} onChange={onChange} />
      <span className="share-permission-icon" aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="share-permission-option-title">{title}</span>
        <span className="share-permission-description">{description}</span>
      </span>
      <span className={`share-permission-check ${selected ? 'is-visible' : ''}`} aria-hidden="true">
        <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
      </span>
    </label>
  );
}

interface SettingRowProps {
  icon: ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

function PermissionSettingRow({ icon, title, description, checked, onCheckedChange }: SettingRowProps) {
  return (
    <div className="share-permission-setting-row" onClick={() => onCheckedChange(!checked)}>
      <span className={`share-permission-icon ${checked ? 'is-active' : ''}`} aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="share-permission-option-title">{title}</span>
        <span className="share-permission-description">{description}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={(event) => {
          event.stopPropagation();
          onCheckedChange(!checked);
        }}
        className={`share-permission-switch ${checked ? 'is-checked' : ''}`}
      >
        <span />
      </button>
    </div>
  );
}

function ModalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="share-permission-section">
      <h4>{title}</h4>
      <div className="share-permission-section-content">{children}</div>
    </section>
  );
}

export function ShareSettingsModal({ shareState, onClose }: ShareSettingsModalProps) {
  const { showToast } = useToast();
  const { t, i18n } = useTranslation(['resume', 'common']);
  const [permission, setPermission] = useState(shareState.permission);
  const [accessLevel, setAccessLevel] = useState(shareState.access_level);
  const [canExport, setCanExport] = useState(shareState.can_export);
  const [desensitized, setDesensitized] = useState(shareState.desensitized);
  const [moreSettingsOpen, setMoreSettingsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expirationDays, setExpirationDays] = useState<number | undefined>();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const savingRef = useRef(saving);
  onCloseRef.current = onClose;
  savingRef.current = saving;

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const unlockScroll = lockModalScroll();
    requestAnimationFrame(() => closeButtonRef.current?.focus());

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingRef.current) onCloseRef.current();
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      unlockScroll();
      previousFocus?.focus();
    };
  }, []);

  const currentExpiry = shareState.expires_at ? new Date(shareState.expires_at) : null;
  const expiry = expirationDays === undefined ? currentExpiry
    : expirationDays === 0 ? null : new Date(Date.now() + expirationDays * 86400000);
  const expired = expiry !== null && expiry.getTime() <= Date.now();
  const expiryLabel = expiry?.toLocaleString(i18n.language, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  const expirySummary = !expiry ? t('share.expiration.forever')
    : expirationDays === undefined
      ? t(expired ? 'share.expiration.expiredAt' : 'share.expiration.expiresAt', { date: expiryLabel })
      : t('share.expiration.days', { count: expirationDays });

  const moreButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (moreSettingsOpen) moreButtonRef.current?.scrollIntoView?.({ block: 'start' });
  }, [moreSettingsOpen]);

  const shareUrl = `${window.location.origin}/resume/${shareState.resume_id}`;
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(t('share.linkCopied'), 'success');
    } catch {
      showToast(t('share.copyFailed'), 'error');
    }
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await updateShareSettings(shareState.resume_id, {
        permission,
        access_level: accessLevel,
        can_export: canExport,
        desensitized,
        ...(permission === 'link_anyone' && expirationDays !== undefined ? { expiration_days: expirationDays } : {}),
      });
      showToast(t('share.settingsSaved'), 'success');
      onClose();
    } catch {
      showToast(t('share.settingsFailed'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="share-permission-layer" role="presentation">
      <div className="share-permission-backdrop modal-backdrop-blur" onClick={() => !saving && onClose()} />
      <div ref={dialogRef} className="share-permission-dialog" role="dialog" aria-modal="true" aria-labelledby="share-permission-title">
        <div className="share-permission-drag-handle" aria-hidden="true"><span /></div>
        <header className="share-permission-header">
          <div className="min-w-0 pr-10">
            <h3 id="share-permission-title">{t('share.settingsTitle')}</h3>
            <p>{t('share.settingsDescription')}</p>
          </div>
          <button ref={closeButtonRef} type="button" className="share-permission-close" onClick={onClose} disabled={saving} aria-label={t('common:button.close')}>
            <X className="h-[18px] w-[18px]" />
          </button>
        </header>

        <div className="share-permission-content">
          <aside className="share-link-panel">
            <QRCodeSVG value={shareUrl} size={164} level="M" marginSize={4} title={t('share.qrCode')} />
            <p>{t(shareState.permission === 'self_only' ? 'share.privateHint' : 'share.qrCodeHint')}</p>
            <button type="button" className="share-permission-cancel" onClick={handleCopyLink}>
              <Copy size={15} aria-hidden="true" />
              {t('share.copyLink')}
            </button>
          </aside>
          <div className="min-w-0">
            <ModalSection title={t('share.permission.title')}>
              <PermissionOptionCard id="perm-self-only" name="permission" value="self_only" icon={<Shield />} title={t('share.permission.selfOnly.title')} description={t('share.permission.selfOnly.description')} selected={permission === 'self_only'} onChange={() => setPermission('self_only')} />
              <PermissionOptionCard id="perm-link-anyone" name="permission" value="link_anyone" icon={<Globe />} title={t('share.permission.anyoneWithLink.title')} description={t('share.permission.anyoneWithLink.description')} selected={permission === 'link_anyone'} onChange={() => setPermission('link_anyone')} />
            </ModalSection>

            {permission === 'link_anyone' && (
              <div className="share-permission-link-options">
                <ModalSection title={t('share.access.title')}>
                  <PermissionOptionCard id="access-view" name="access_level" value="view" icon={<Eye />} title={t('share.access.viewOnly.title')} description={t('share.access.viewOnly.description')} selected={accessLevel === 'view'} onChange={() => setAccessLevel('view')} />
                  <PermissionOptionCard id="access-edit" name="access_level" value="edit" icon={<Copy />} title={t('share.access.editable.title')} description={t('share.access.editable.description')} selected={accessLevel === 'edit'} onChange={() => setAccessLevel('edit')} />
                </ModalSection>

                <button
                  type="button"
                  className={`share-more-settings-toggle ${moreSettingsOpen ? 'is-open' : ''}`}
                  ref={moreButtonRef}
                  aria-expanded={moreSettingsOpen}
                  onClick={() => setMoreSettingsOpen((open) => !open)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="share-more-settings-title">{t('share.moreSettings.title')}</span>
                    <span className="share-more-settings-summary">
                      {t('share.moreSettings.summary', {
                        expiration: expirySummary,
                        privacy: t(desensitized ? 'share.moreSettings.desensitized' : 'share.moreSettings.notDesensitized'),
                        export: t(canExport ? 'share.moreSettings.exportAllowed' : 'share.moreSettings.exportBlocked'),
                      })}
                    </span>
                  </span>
                  <ChevronDown className="share-more-settings-chevron" size={16} aria-hidden="true" />
                </button>

                {moreSettingsOpen && (
                  <div className="share-more-settings-content">
                    <ModalSection title={t('share.expiration.title')}>
                      <div className="share-expiration-panel">
                        <div className="share-expiration-heading">
                          <span className="share-permission-icon" aria-hidden="true"><Clock3 /></span>
                          <div>
                            <span className="share-permission-option-title">{t('share.expiration.heading')}</span>
                            <span className="share-permission-description">{t('share.expiration.description')}</span>
                          </div>
                        </div>
                        <div className="share-expiration-options" role="radiogroup" aria-label={t('share.expiration.title')}>
                          {currentExpiry && (
                            <label className={`share-expiration-choice share-expiration-keep ${expirationDays === undefined ? 'is-selected' : ''}`}>
                              <input className="sr-only" type="radio" name="expiration" checked={expirationDays === undefined} onChange={() => setExpirationDays(undefined)} />
                              {t('share.expiration.keep')}
                              {expirationDays === undefined && <Check size={14} aria-hidden="true" />}
                            </label>
                          )}
                          {[0, 1, 7, 30].map((days) => (
                            <label key={days} className={`share-expiration-choice ${(expirationDays ?? (currentExpiry ? -1 : 0)) === days ? 'is-selected' : ''}`}>
                              <input className="sr-only" type="radio" name="expiration" value={days} checked={(expirationDays ?? (currentExpiry ? -1 : 0)) === days} onChange={() => setExpirationDays(days)} />
                              {days === 0 ? t('share.expiration.forever') : t('share.expiration.days', { count: days })}
                            </label>
                          ))}
                        </div>
                        <p className={`share-expiration-summary ${expired ? 'is-expired' : ''}`} role="status">
                          {expiry ? t(expired ? 'share.expiration.expiredAt' : expirationDays === undefined ? 'share.expiration.expiresAt' : 'share.expiration.previewAt', { date: expiryLabel }) : t('share.expiration.foreverHint')}
                        </p>
                        {expired && <p className="share-expiration-help">{t('share.expiration.renewHint')}</p>}
                      </div>
                    </ModalSection>

                    <ModalSection title={t('share.otherSettings.title')}>
                      <div className="share-permission-settings-panel">
                        <PermissionSettingRow icon={<EyeOff />} title={t('share.desensitize.enabled.title')} description={t('share.desensitize.enabled.description')} checked={desensitized} onCheckedChange={setDesensitized} />
                        <PermissionSettingRow icon={<Download />} title={t('share.exportPermission.allowExport.title')} description={t('share.exportPermission.allowExport.description')} checked={canExport} onCheckedChange={setCanExport} />
                      </div>
                    </ModalSection>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <footer className="share-permission-footer">
          <button type="button" className="share-permission-cancel" onClick={onClose} disabled={saving}>{t('common:button.cancel')}</button>
          <button type="button" className="share-permission-save" onClick={handleSave} disabled={saving}>
            <span className={saving ? 'invisible' : ''}>{t('share.saveSettings')}</span>
            {saving && <span className="share-permission-spinner" aria-label={t('common:saving')} />}
          </button>
        </footer>
      </div>

      <style>{`
        .share-permission-layer { position: fixed; inset: 0; z-index: 10040; display: flex; align-items: center; justify-content: center; padding: 24px 16px; }
        .share-permission-backdrop { position: absolute; inset: 0; background: rgba(15,23,42,.38); animation: share-backdrop-in 200ms ease-out; }
        .share-permission-dialog { position: relative; display: flex; width: min(720px, calc(100vw - 32px)); height: min(480px, calc(100dvh - 48px)); flex-direction: column; overflow: clip; border: 1px solid rgba(15,23,42,.08); border-radius: 20px; background: #fff; box-shadow: 0 28px 80px rgba(15,23,42,.18), 0 8px 28px rgba(15,23,42,.08); color: #1f2937; animation: share-dialog-in 210ms cubic-bezier(.2,.8,.2,1); }
        .share-permission-drag-handle { display: none; }
        .share-permission-header { position: relative; flex: none; padding: 20px 22px 16px; border-bottom: 1px solid rgba(31,45,61,.06); }
        .share-permission-header h3 { font-size: 18px; line-height: 26px; font-weight: 600; letter-spacing: -.01em; }
        .share-permission-header p { margin-top: 4px; font-size: 13px; line-height: 20px; color: #7c8798; }
        .share-permission-close { position: absolute; top: 18px; right: 20px; display: grid; width: 32px; height: 32px; place-items: center; border-radius: 9px; color: #7c8798; transition: color 170ms, background-color 170ms; }
        .share-permission-close:hover { color: #374151; background: #f1f5f9; }
        .share-link-panel { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-bottom: 20px; }
        .share-link-panel > svg { background: white; border: 1px solid #e8edf3; border-radius: 14px; }
        .share-link-panel p { font-size: 12px; color: #667085; text-align: center; }
        .dark .share-link-panel p { color: rgba(255,255,255,.68); }
        .share-link-panel button { display: flex; align-items: center; justify-content: center; gap: 8px; min-width: 164px; padding: 0 12px; height: 38px; border-radius: 10px; font-size: 14px; font-weight: 500; }
        @media (min-width: 640px) {
          .share-permission-content { display: grid; grid-template-columns: 208px minmax(0, 1fr); gap: 22px; }
          .share-link-panel { align-self: start; margin: 0; padding-right: 22px; border-right: 1px solid rgba(148,163,184,.22); }
        }
        @media (min-width: 640px) and (min-height: 510px) {
          .share-link-panel { position: sticky; top: 0; }
        }
        .share-permission-content { min-height: 0; flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 18px 22px 22px; scrollbar-gutter: stable; }
        .share-permission-content::-webkit-scrollbar { width: 4px; }
        .share-permission-content::-webkit-scrollbar-track { background: transparent; }
        .share-permission-content::-webkit-scrollbar-thumb { border-radius: 999px; background: rgba(148,163,184,.32); }
        .share-permission-content::-webkit-scrollbar-thumb:hover { background: rgba(148,163,184,.5); }
        .share-permission-content::-webkit-scrollbar-button { display: none !important; width: 0 !important; height: 0 !important; }
        @-moz-document url-prefix() {
          .share-permission-content { scrollbar-width: thin; scrollbar-color: rgba(148,163,184,.35) transparent; }
        }
        .share-permission-section + .share-permission-section, .share-permission-link-options { margin-top: 22px; }
        .share-permission-link-options .share-permission-section + .share-permission-section { margin-top: 22px; }
        .share-permission-section h4 { margin: 0 0 8px; font-size: 13px; line-height: 19px; font-weight: 600; color: #475467; }
        .share-permission-section-content { display: grid; gap: 8px; }
        .share-more-settings-toggle { display: flex; width: 100%; align-items: center; gap: 12px; margin-top: 12px; scroll-margin-top: 16px; padding: 10px 12px; border: 1px solid #e8edf3; border-radius: 12px; text-align: left; background: #fff; transition: background-color 170ms, border-color 170ms; }
        .share-more-settings-toggle:hover { border-color: #dce3ec; background: #f8fafc; }
        .share-more-settings-title, .share-more-settings-summary { display: block; }
        .share-more-settings-title { color: #344054; font-size: 13px; line-height: 19px; font-weight: 600; }
        .share-more-settings-summary { margin-top: 2px; color: #667085; font-size: 12px; line-height: 16px; }
        .share-more-settings-chevron { flex: none; color: #7c8798; transition: transform 170ms; }
        .share-more-settings-toggle.is-open .share-more-settings-chevron { transform: rotate(180deg); }
        .share-more-settings-content { padding-top: 18px; }
        @media (min-width: 640px) {
          .share-permission-link-options { margin-top: 12px; }
          .share-permission-section-content:has(> .share-permission-option) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .share-permission-section .share-permission-option { align-items: flex-start; padding: 9px 10px; gap: 6px; }
          .share-permission-option .share-permission-icon { display: none; }
          .share-permission-option .share-permission-description { display: block; }
          .share-permission-check { margin-top: 1px; }
        }
        .share-permission-option { display: flex; min-height: 64px; align-items: center; gap: 10px; padding: 10px 12px; border: 1px solid #e8edf3; border-radius: 14px; background: #fff; cursor: pointer; transition: color 170ms, border-color 170ms, background-color 170ms; }
        .share-permission-option:hover { border-color: #dce3ec; background: #f8fafc; }
        .share-permission-option.is-selected { border-color: var(--theme-accent); background: var(--theme-accent-soft); }
        .share-permission-icon { display: grid; width: 32px; height: 32px; flex: none; place-items: center; border-radius: 10px; background: #f3f6f9; color: #8994a5; transition: color 170ms, background-color 170ms; }
        .share-permission-icon svg { width: 16px; height: 16px; }
        .is-selected .share-permission-icon, .share-permission-icon.is-active { color: var(--theme-accent); }
        .share-permission-option-title, .share-permission-description { display: block; }
        .share-permission-option-title { font-size: 14px; line-height: 20px; font-weight: 500; color: #263244; }
        .share-permission-description { display: -webkit-box; margin-top: 2px; overflow: hidden; font-size: 12px; line-height: 1.45; color: #98a2b3; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
        .share-permission-check { display: grid; width: 18px; height: 18px; flex: none; place-items: center; border: 1px solid #d8e0e9; border-radius: 50%; color: transparent; transition: color 170ms, border-color 170ms, background-color 170ms; }
        .share-permission-check.is-visible { border-color: var(--theme-accent); background: var(--theme-accent); color: var(--theme-accent-foreground); }
        .share-permission-settings-panel { overflow: hidden; border: 1px solid #e8edf3; border-radius: 14px; background: #fff; }
        .share-expiration-panel { padding: 12px; border: 1px solid #e8edf3; border-radius: 14px; }
        .share-expiration-heading { display: flex; align-items: center; gap: 10px; }
        .share-expiration-options { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-top: 14px; }
        .share-expiration-choice { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 38px; padding: 6px 3px; border: 1px solid #e8edf3; border-radius: 9px; color: #667085; font-size: 12px; font-weight: 500; cursor: pointer; transition: background-color 170ms, border-color 170ms, color 170ms; }
        .share-expiration-choice:hover { background: #f8fafc; }
        .share-expiration-choice.is-selected { border-color: var(--theme-accent); color: var(--theme-accent); background: var(--theme-accent-soft); }
        .share-expiration-choice:has(input:focus-visible) { outline: 3px solid color-mix(in srgb, var(--theme-accent) 22%, transparent); outline-offset: 2px; }
        .share-expiration-keep { grid-column: 1 / -1; }
        .share-expiration-summary, .share-expiration-help { margin: 10px 0 0; font-size: 12px; line-height: 1.6; color: #7c8798; overflow-wrap: anywhere; }
        .share-expiration-summary.is-expired { color: #b45309; }
        .share-expiration-help { margin-top: 3px; }
        .share-permission-setting-row { display: grid; min-height: 64px; grid-template-columns: 32px minmax(0,1fr) auto; align-items: center; gap: 10px; padding: 10px 12px; cursor: pointer; transition: background-color 170ms; }
        .share-permission-setting-row + .share-permission-setting-row { border-top: 1px solid rgba(15,23,42,.06); }
        .share-permission-setting-row:hover { background: #f8fafc; }
        .share-permission-switch { position: relative; width: 42px; height: 24px; flex: none; border-radius: 999px; background: #dfe5ec; transition: background-color 180ms; }
        .share-permission-switch span { position: absolute; top: 4px; left: 4px; width: 16px; height: 16px; border-radius: 50%; background: white; box-shadow: 0 1px 3px rgba(15,23,42,.22); transition: transform 180ms; }
        .share-permission-switch.is-checked { background: var(--theme-accent); }
        .share-permission-switch.is-checked span { transform: translateX(18px); }
        .share-permission-footer { display: flex; min-height: 68px; flex: none; justify-content: flex-end; gap: 10px; padding: 12px 20px calc(16px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid rgba(15,23,42,.06); background: transparent; }
        .share-permission-footer button { position: relative; height: 40px; border-radius: 10px; padding: 0 16px; font-size: 14px; font-weight: 500; transition: background-color 170ms, color 170ms, opacity 170ms, transform 120ms; }
        .share-permission-cancel { border: 1px solid #e3e8ef; background: #fff; color: #596579; }
        .share-permission-cancel:hover { background: #eef2f6; color: #344054; }
        .share-permission-save { width: 104px; background: var(--theme-accent); color: var(--theme-accent-foreground); box-shadow: 0 4px 12px color-mix(in srgb, var(--theme-accent) 22%, transparent); }
        .share-permission-save:hover { opacity: .9; }
        .share-permission-save:active { transform: scale(.985); }
        .share-permission-footer button:disabled { cursor: not-allowed; opacity: .68; }
        .share-permission-spinner { position: absolute; top: 50%; left: 50%; width: 16px; height: 16px; margin: -8px; border: 2px solid color-mix(in srgb, var(--theme-accent-foreground) 35%, transparent); border-top-color: var(--theme-accent-foreground); border-radius: 50%; animation: share-spin .7s linear infinite; }
        .share-permission-dialog :focus-visible { outline: 3px solid color-mix(in srgb, var(--theme-accent) 22%, transparent); outline-offset: 2px; }
        .share-permission-option:has(input:focus-visible) { outline: 3px solid color-mix(in srgb, var(--theme-accent) 22%, transparent); outline-offset: 2px; }
        @keyframes share-dialog-in { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: none; } }
        @keyframes share-backdrop-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes share-spin { to { transform: rotate(360deg); } }
        .dark .share-permission-backdrop { background: rgba(3,7,18,.32); }
        .dark .share-permission-dialog { border-color: rgba(255,255,255,.08); background: rgba(20,24,32,.78); color: rgba(255,255,255,.9); box-shadow: 0 24px 64px rgba(0,0,0,.38), 0 4px 16px rgba(0,0,0,.22); -webkit-backdrop-filter: blur(20px) saturate(140%); backdrop-filter: blur(20px) saturate(140%); }
        .dark .share-permission-header, .dark .share-permission-footer { border-color: rgba(255,255,255,.07); }
        .dark .share-permission-header p, .dark .share-permission-description { color: rgba(255,255,255,.58); }
        .dark .share-permission-close { color: rgba(255,255,255,.52); }
        .dark .share-permission-close:hover, .dark .share-permission-cancel:hover { color: rgba(255,255,255,.9); background: rgba(255,255,255,.08); }
        .dark .share-permission-section h4 { color: rgba(255,255,255,.62); }
        .dark .share-more-settings-toggle { border-color: rgba(255,255,255,.08); background: rgba(255,255,255,.035); }
        .dark .share-more-settings-toggle:hover { background: rgba(255,255,255,.06); }
        .dark .share-more-settings-title { color: rgba(255,255,255,.9); }
        .dark .share-more-settings-summary { color: rgba(255,255,255,.52); }
        .dark .share-expiration-panel, .dark .share-expiration-choice { border-color: rgba(255,255,255,.08); background: rgba(255,255,255,.035); }
        .dark .share-expiration-choice, .dark .share-expiration-summary, .dark .share-expiration-help { color: rgba(255,255,255,.58); }
        .dark .share-expiration-choice:hover { background: rgba(255,255,255,.06); }
        .dark .share-expiration-choice.is-selected { border-color: var(--theme-accent); color: var(--theme-accent); background: var(--theme-accent-soft); }
        .dark .share-expiration-summary.is-expired { color: #fbbf24; }
        .dark .share-permission-option, .dark .share-permission-settings-panel { border-color: rgba(255,255,255,.08); background: rgba(255,255,255,.035); }
        .dark .share-permission-option:hover, .dark .share-permission-setting-row:hover { border-color: rgba(255,255,255,.13); background: rgba(255,255,255,.06); }
        .dark .share-permission-option.is-selected { border-color: var(--theme-accent); background: var(--theme-accent-soft); }
        .dark .share-permission-setting-row + .share-permission-setting-row { border-color: rgba(255,255,255,.07); }
        .dark .share-permission-icon { background: rgba(255,255,255,.055); color: rgba(255,255,255,.48); }
        .dark .is-selected .share-permission-icon, .dark .share-permission-icon.is-active { color: var(--theme-accent); background: var(--theme-accent-soft); }
        .dark .share-permission-option-title { color: rgba(255,255,255,.9); }
        .dark .share-permission-check { border-color: rgba(255,255,255,.2); }
        .dark .share-permission-check.is-visible { border-color: var(--theme-accent); background: var(--theme-accent); color: var(--theme-accent-foreground); }
        .dark .share-permission-switch { background: rgba(255,255,255,.16); }
        .dark .share-permission-switch.is-checked { background: var(--theme-accent); }
        .dark .share-permission-footer { background: transparent; }
        .dark .share-permission-cancel { border-color: rgba(255,255,255,.09); background: rgba(255,255,255,.045); color: rgba(255,255,255,.66); }
        @media (max-width: 639px) {
          .share-permission-layer { align-items: flex-end; padding: 12px 0 0; }
          .share-permission-dialog { width: 100%; height: min(760px, calc(100dvh - 12px)); border-width: 1px 1px 0; border-radius: 22px 22px 0 0; animation-name: share-sheet-in; }
          .share-permission-drag-handle { display: grid; height: 18px; flex: none; place-items: end center; }
          .share-permission-drag-handle span { width: 36px; height: 4px; border-radius: 999px; background: rgba(148,163,184,.48); }
          .share-permission-header { padding: 16px 18px 14px; }
          .share-permission-close { top: 14px; right: 16px; }
          .share-permission-content { padding: 18px; }
          .share-permission-footer { padding: 12px 18px calc(12px + env(safe-area-inset-bottom, 0px)); }
          .share-permission-footer button { min-width: 0; flex: 1; }
          .share-permission-save { width: auto; }
        }
        @keyframes share-sheet-in { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .share-permission-backdrop, .share-permission-dialog, .share-permission-spinner { animation-duration: .01ms !important; } }
      `}</style>
    </div>,
    document.body,
  );
}
