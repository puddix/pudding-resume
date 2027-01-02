import { useCallback, useEffect, useState } from 'react';
import { Fingerprint, Github } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { addPasskey, startGitHub } from '../../api/identity';
import { api } from '../../utils/api';
import { workspaceCardClass } from '../../components/common/WorkspaceControls';

interface Methods {
  identities: { id: string; provider: string; label: string }[];
  passkeys: { id: string; created_at: string }[];
}

export function LoginMethods({ hasPassword }: { hasPassword: boolean }) {
  const { githubEnabled, passkeyEnabled } = useAuth();
  const { t } = useTranslation('auth');
  const [methods, setMethods] = useState<Methods>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setMethods(await api.get<Methods>('/api/user/identities'));
  }, []);
  useEffect(() => {
    if (githubEnabled || passkeyEnabled) load().catch(() => setError('methods.loadFailed'));
  }, [githubEnabled, passkeyEnabled, load]);

  if (!githubEnabled && !passkeyEnabled) return null;
  const github = methods?.identities.find(item => item.provider === 'github');
  const count = Number(hasPassword) + Number(!!github && !!githubEnabled)
    + (passkeyEnabled ? methods?.passkeys.length ?? 0 : 0);

  async function run(action: () => Promise<void>, failure: string) {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  function remove(id: string) {
    return <button type="button" className="profile-secondary" disabled={busy || count <= 1}
      onClick={() => {
        if (window.confirm(t('methods.confirm'))) {
          void run(() => api.del<void>(`/api/user/identities/${id}`), 'methods.removeFailed');
        }
      }}>{t('methods.remove')}</button>;
  }

  return (
    <section className={`admin-list profile-panel lg:col-span-2 ${workspaceCardClass}`}>
      <h2 className="font-semibold">{t('methods.title')}</h2>
      {methods && <div className="mt-4 grid gap-4 text-sm">
        {githubEnabled && <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2"><Github size={18} />GitHub {github?.label}</span>
          {github ? remove(github.id) : <button type="button" className="profile-primary" disabled={busy}
            onClick={() => run(() => startGitHub(true), 'methods.failed')}>{t('methods.link')}</button>}
        </div>}
        {passkeyEnabled && <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2"><Fingerprint size={18} />{t('methods.keys')}</span>
            <button type="button" className="profile-primary" disabled={busy}
              onClick={() => run(addPasskey, 'methods.passkeyFailed')}>{t('methods.add')}</button>
          </div>
          {methods.passkeys.map(key => <div className="flex flex-wrap items-center justify-between gap-2" key={key.id}>
            <span>{t('methods.created')} {new Date(key.created_at).toLocaleString()} · {key.id.slice(0, 6)}</span>
            {remove(key.id)}
          </div>)}
        </>}
        {!hasPassword && <p>{t('methods.recovery')}</p>}
      </div>}
      {error && <p role="alert" className="mt-2 text-sm text-red-500">{t(error)}</p>}
    </section>
  );
}
