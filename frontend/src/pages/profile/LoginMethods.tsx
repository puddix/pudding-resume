import { useState } from 'react';
import { Check, Fingerprint, Github, KeyRound, Mail, Pencil, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { addPasskey, startGitHub, unlinkWithPasskey } from '../../api/identity';
import { api } from '../../utils/api';
import { useToast } from '../../components/common/Toast';
import { workspaceCardClass } from '../../components/common/WorkspaceControls';
import type { LoginMethodsState } from './useLoginMethods';

type Editor = { action: 'rename' | 'remove'; id: string; label: string };

export function LoginMethods({ methods, hasPassword }: { methods: LoginMethodsState; hasPassword: boolean }) {
  const { profile } = useAuth();
  const { t, i18n } = useTranslation('auth');
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<Editor>();
  const { githubEnabled, passkeyEnabled, github, keys, reload } = methods;
  if (!githubEnabled && !passkeyEnabled) return null;
  const last = Number(hasPassword) + Number(!!github) + keys.length <= 1;

  async function run(action: () => Promise<void>, failure: string, success?: string) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      setEditor(undefined);
      if (success) {
        showToast(t(success), 'success');
        reload();
      }
    } catch {
      showToast(t(failure), 'error');
    } finally {
      setBusy(false);
    }
  }

  function remove(id: string, label: string, text: string) {
    return <button type="button" className="admin-list-control" disabled={busy || last}
      title={last ? t('methods.last') : undefined}
      onClick={() => setEditor({ action: 'remove', id, label })}>{text}</button>;
  }

  function controls(id: string) {
    if (editor?.id !== id) return null;
    if (editor.action === 'rename') {
      return (
        <form className="admin-form profile-key-rename"
          onKeyDown={event => {
            if (event.key === 'Escape' && !busy && !event.nativeEvent.isComposing) setEditor(undefined);
          }}
          onSubmit={event => {
            event.preventDefault();
            const name = String(new FormData(event.currentTarget).get('value') ?? '').trim();
            if (!name) return showToast(t('methods.renameFailed'), 'error');
            void run(() => api.put(`/api/user/passkeys/${id}`, { name }),
              'methods.renameFailed', 'methods.renamed');
          }}>
          <input className="admin-input profile-form-input" required name="value" autoComplete="off"
            autoFocus onFocus={event => event.currentTarget.select()} maxLength={40}
            defaultValue={editor.label} disabled={busy} placeholder={t('methods.keyName')}
            aria-label={t('methods.keyName')} />
          <div className="flex gap-2">
            <button className="profile-primary" type="submit" disabled={busy}>
              <Check size={15} aria-hidden />{t('common:save')}
            </button>
            <button type="button" className="admin-list-control" disabled={busy} onClick={() => setEditor(undefined)}>
              {t('common:cancel')}
            </button>
          </div>
        </form>
      );
    }
    return (
      <form className="admin-form profile-method-editor" onSubmit={event => {
        event.preventDefault();
        if (!hasPassword) return;
        const password = new FormData(event.currentTarget).get('value');
        void run(() => api.del(`/api/user/identities/${id}`, { password }),
          'methods.verifyFailed', 'methods.removed');
      }}>
        <strong>{t('methods.verify', { label: editor.label })}</strong>
        <div className="flex flex-wrap items-center gap-2">
          {hasPassword && <>
            <input className="admin-input profile-form-input" required name="value"
              autoComplete="current-password" type="password" placeholder={t('methods.password')}
              aria-label={t('methods.password')} />
            <button className="profile-primary" type="submit" disabled={busy}>
              {t('methods.confirmRemove')}
            </button>
          </>}
          {keys.length > 0 && <button type="button" className="admin-list-control" disabled={busy}
            onClick={() => run(() => unlinkWithPasskey(id), 'methods.verifyFailed', 'methods.removed')}>
            <Fingerprint size={15} />{t('methods.verifyKey')}
          </button>}
          <button type="button" className="admin-list-control" disabled={busy} onClick={() => setEditor(undefined)}>
            {t('common:cancel')}
          </button>
        </div>
      </form>
    );
  }

  return (
    <section className={`admin-list profile-panel lg:col-span-2 ${workspaceCardClass}`} aria-busy={busy}>
      <header className="admin-record-heading">
        <span className="admin-record-icon"><ShieldCheck size={19} /></span>
        <h2>{t('methods.title')}</h2>
      </header>
      {methods.failed ? <div className="profile-method-row" role="alert">
        {t('methods.loadFailed')}<button className="admin-list-control" onClick={reload}>{t('common:retry')}</button>
      </div> : <>
        <div className="profile-method-row">
          <div className="profile-method-info">
            <Mail size={19} /><div><strong>{t('methods.mail')}</strong><p>{profile?.email}</p></div>
          </div>
          <button type="button" className="admin-list-control" onClick={() => {
            document.getElementById(hasPassword ? 'profile-old-password' : 'profile-new-password')?.focus();
          }}>{t(hasPassword ? 'methods.editPassword' : 'methods.setPassword')}</button>
        </div>
        {githubEnabled && <div className="profile-method-row">
          <div className="profile-method-info">
            <Github size={19} aria-hidden />
            <div><strong>GitHub</strong>
              {github && <span className="profile-linked">{t('methods.bound')}</span>}
              <p>{github ? `@${github.label}` : t('methods.githubHint')}</p>
            </div>
          </div>
          {github ? remove(github.id, `GitHub @${github.label}`, t('methods.unlink')) : <button type="button" className="profile-primary" disabled={busy}
            onClick={() => run(() => startGitHub(true), 'methods.failed')}>{t('methods.link')}</button>}
          {github && controls(github.id)}
        </div>}
        {passkeyEnabled && <>
          <div className="profile-method-row">
            <div className="profile-method-info">
              <Fingerprint size={20} /><div><strong>{t('methods.keys')}</strong><p>{t('methods.keyHint')}</p></div>
            </div>
            <button type="button" className="profile-primary" disabled={busy}
              onClick={() => run(addPasskey, 'methods.passkeyFailed', 'methods.added')}>{t('methods.add')}</button>
          </div>
          {keys.map(key => {
            const name = key.name || `${t('methods.keys')} · ${key.id.slice(0, 6)}`;
            const renaming = editor?.id === key.id && editor.action === 'rename';
            return <div className="profile-method-row profile-method-key" key={key.id}>
              <div className="profile-method-info">
                <span className="profile-key-icon"><KeyRound size={16} aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  {renaming ? controls(key.id) : <strong>{name}</strong>}
                  <p>{t('methods.created')} {new Date(key.created_at).toLocaleString(i18n.language)}</p>
                </div>
              </div>
              {!renaming && <>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="admin-list-control" disabled={busy}
                    onClick={() => setEditor({ action: 'rename', id: key.id, label: name })}>
                    <Pencil size={14} aria-hidden />{t('methods.rename')}
                  </button>
                  {remove(key.id, name, t('methods.remove'))}
                </div>
                {controls(key.id)}
              </>}
            </div>;
          })}
        </>}
        {!hasPassword && <p className="mt-3 text-sm text-[var(--list-muted)]">{t('methods.recovery')}</p>}
      </>}
    </section>
  );
}
