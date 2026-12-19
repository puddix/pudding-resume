import { defaultFooterSettings, type FooterSettings } from '../config/siteSettings';
import { api, publicRequest } from '../utils/api';

type StoredFooter = Omit<FooterSettings, 'qq_group_number'> & {
  qq_group_number?: string | null;
  qq_group_url?: string;
};

function normalizeFooter(footer: StoredFooter): FooterSettings {
  if (!Array.isArray(footer?.explore_links)) throw new Error();
  // Older settings only stored an invitation. An explicitly cleared number stays hidden.
  const legacyNumber = footer.qq_group_url === 'https://qm.qq.com/q/uyt2KaFEjK'
    ? defaultFooterSettings.qq_group_number : '';
  return {
    ...footer,
    github_name: footer.github_name?.trim().toLowerCase() === 'github' ? '' : footer.github_name,
    qq_group_number: footer.qq_group_number ?? legacyNumber,
  };
}

export async function fetchFooterSettings(): Promise<FooterSettings> {
  const { footer } = await publicRequest<{ footer: StoredFooter | null }>('/api/footer');
  return footer === null ? defaultFooterSettings : normalizeFooter(footer);
}

export async function updateFooterSettings(settings: FooterSettings): Promise<FooterSettings> {
  const { footer } = await api.put<{ footer: StoredFooter }>('/api/admin/footer', settings);
  return normalizeFooter(footer);
}
