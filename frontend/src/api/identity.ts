import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';
import type { AuthResponse } from '../types/auth';
import { api } from '../utils/api';

interface Ceremony<T> {
  id: string;
  options: { publicKey: T };
}

export async function startGitHub(link: boolean) {
  const { url } = await api.post<{ url: string }>(link ? '/api/user/github/start' : '/api/auth/github/start', {});
  window.location.assign(url);
}

export async function authenticatePasskey() {
  const { startAuthentication } = await import('@simplewebauthn/browser');
  const { id, options } = await api.post<Ceremony<PublicKeyCredentialRequestOptionsJSON>>('/api/auth/passkey/start', {});
  const response = await startAuthentication({ optionsJSON: options.publicKey });
  return api.post<AuthResponse>(`/api/auth/passkey/finish/${id}`, response);
}

export async function addPasskey() {
  const { startRegistration } = await import('@simplewebauthn/browser');
  const { id, options } = await api.post<Ceremony<PublicKeyCredentialCreationOptionsJSON>>('/api/user/passkey/start', {});
  const response = await startRegistration({ optionsJSON: options.publicKey });
  await api.post(`/api/user/passkey/finish/${id}`, response);
}

export async function unlinkWithPasskey(target: string) {
  const { startAuthentication } = await import('@simplewebauthn/browser');
  const path = `/api/user/identities/${target}`;
  const { id, options } = await api.post<Ceremony<PublicKeyCredentialRequestOptionsJSON>>(`${path}/verify`, {});
  const response = await startAuthentication({ optionsJSON: options.publicKey });
  await api.del(`${path}?challenge=${id}`, response);
}
