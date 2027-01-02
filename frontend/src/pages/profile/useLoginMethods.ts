import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../utils/api';

interface Methods {
  identities: { id: string; provider: string; label: string }[];
  passkeys: { id: string; name: string; created_at: string }[];
}

export function useLoginMethods() {
  const { profile, githubEnabled, passkeyEnabled, isLoggedIn, registrationConfigStatus } = useAuth();
  const userId = isLoggedIn && (githubEnabled || passkeyEnabled) ? profile?.id : undefined;
  const [result, setResult] = useState<{ userId: string; data?: Methods }>();
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(n => n + 1), []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    api.get<Methods>('/api/user/identities').then(
      data => { if (active) setResult({ userId, data }); },
      () => { if (active) setResult({ userId }); },
    );
    return () => { active = false; };
  }, [userId, revision]);

  const current = result?.userId === userId ? result : undefined;
  // The public config arrives separately. Until it resolves, false flags are provisional.
  const initialLoading = !!profile && isLoggedIn && (
    registrationConfigStatus === 'loading' || (!!userId && !current)
  );
  const github = githubEnabled ? current?.data?.identities.find(item => item.provider === 'github') : undefined;
  const keys = passkeyEnabled ? current?.data?.passkeys ?? [] : [];
  return {
    githubEnabled, passkeyEnabled, github, keys, reload, initialLoading,
    ready: !!current?.data, failed: !!current && !current.data,
  };
}

export type LoginMethodsState = ReturnType<typeof useLoginMethods>;
