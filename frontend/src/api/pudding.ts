import { api } from '../utils/api';
import { getAIConfig } from '../utils/aiConfig';
import i18n from '../utils/i18n';

export const features = ['polish', 'diagnose', 'ats', 'service', 'translate'] as const;
export type Feature = typeof features[number];
export type Prices = Record<Feature, number>;
export type Wallet = {
  wallet: { balance: number; frozen: number };
  official: boolean;
  prices: Prices;
  entries: Array<{
    id: string;
    feature: Feature | 'welcome' | 'grant' | 'checkin';
    amount: number;
    status: 'completed' | 'pending' | 'refunded';
    created_at: string;
  }>;
  more: boolean;
};

export type PuddingSummary = {
  balance: number;
  checked_in: boolean;
  awarded: number;
  reset_in_ms: number;
};
export const fetchPuddingSummary = () => api.get<PuddingSummary>('/api/user/pudding/summary');
export async function checkInPudding() {
  const result = await api.post<PuddingSummary>('/api/user/pudding/check-in', {});
  window.dispatchEvent(new Event('pudding:updated'));
  return result;
}

export const fetchWallet = (page = 1) => api.get<Wallet>(`/api/user/pudding?page=${page}`);
export const savePrices = (prices: Prices) => api.put<Prices>('/api/admin/pudding/prices', prices);
export const grantPudding = (id: string, amount: number, requestId: string) =>
  api.post<{ balance: number }>(`/api/admin/users/${id}/pudding`, { amount, request_id: requestId });

export function featureLabels(zh: boolean) {
  return zh
    ? { polish: '文本润色', diagnose: '简历诊断', ats: 'ATS 检测', service: 'AI 导入', translate: '整份翻译', welcome: '首次赠送', grant: '管理员发放', checkin: '每日签到' }
    : { polish: 'Polish', diagnose: 'Diagnosis', ats: 'ATS check', service: 'AI import', translate: 'Translation', welcome: 'Welcome gift', grant: 'Admin credit', checkin: 'Daily check-in' };
}

let currentAccount: string | undefined;
export function setPuddingAccount(id?: string) {
  currentAccount = id;
}

export function usesOfficialAI(id = currentAccount) {
  if (!id) return false;
  const preference = localStorage.getItem('pudding:official:' + id);
  return preference === null ? !getAIConfig().apiKey.trim() : preference === 'true';
}

export function selectOfficialAI(id: string, enabled: boolean) {
  localStorage.setItem('pudding:official:' + id, String(enabled));
}

type PuddingConfirmation = (details: {
  label: string;
  price: number;
  balance: number;
  zh: boolean;
}) => Promise<boolean>;

let requestConfirmation: PuddingConfirmation | undefined;
export function registerPuddingConfirmation(handler: PuddingConfirmation) {
  requestConfirmation = handler;
  return () => {
    if (requestConfirmation === handler) requestConfirmation = undefined;
  };
}

export async function confirmPudding(feature: Feature) {
  const zh = i18n.language.startsWith('zh');
  const account = currentAccount;
  const { official, prices, wallet } = await fetchWallet();
  if (!official || !account || account !== currentAccount) {
    throw new Error(zh ? '官方 AI 暂不可用，请在「设置 → AI 服务商」中启用自定义 AI 服务商。' : 'Official AI is unavailable. Enable a custom provider in Settings → AI Service.');
  }
  const price = prices[feature];
  if (wallet.balance < price) {
    throw new Error(zh ? `需要 ${price} 布丁，当前余额 ${wallet.balance}。可在「设置 → AI 服务商」中启用自定义 AI 服务商。` : `Need ${price} Pudding, balance ${wallet.balance}. Enable a custom provider in Settings → AI Service.`);
  }
  const label = featureLabels(zh)[feature];
  const ok = await requestConfirmation?.({ label, price, balance: wallet.balance, zh });
  if (!ok || account !== currentAccount) {
    throw new DOMException(zh ? '已取消，未扣费' : 'Cancelled without charge', 'AbortError');
  }
  return { price, request_id: crypto.randomUUID() };
}
