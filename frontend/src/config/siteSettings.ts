export interface FooterLink {
  label: string;
  url: string;
}

export interface FooterSettings {
  explore_title: string;
  explore_links: FooterLink[];
  social_title: string;
  github_name: string;
  github_url: string;
  qq_group_number: string;
  email: string;
  info_title: string;
  icp_number: string;
  icp_url: string;
  police_number: string;
  police_url: string;
  copyright: string;
}

export const builtInFooterLabels: Record<string, string> = {
  '/resumes': 'footer.product.start',
  '/templates': 'footer.product.templates',
  '/settings': 'footer.product.settings',
};

// Blank titles and built-in link labels follow the visitor's language.
export const defaultFooterSettings: FooterSettings = {
  explore_title: '',
  explore_links: Object.keys(builtInFooterLabels).map(url => ({ label: '', url })),
  social_title: '',
  github_name: '',
  github_url: 'https://github.com/puddix/pudding-resume',
  qq_group_number: '1057051203',
  email: 'mikulc33@gmail.com',
  info_title: '',
  icp_number: '萌ICP备20266610号',
  icp_url: '',
  police_number: '',
  police_url: '',
  copyright: '© 2026 布丁简历. All rights reserved.',
};

export function githubUsername(url: string): string {
  return /^https?:\/\/(?:www\.)?github\.com\/([^/?#]+)/i.exec(url)?.[1] ?? '';
}

export function isFooterUrl(value: string, allowPath = false): boolean {
  if (!value || /[\\\s]/.test(value) || new TextEncoder().encode(value).length > 2048) return false;
  if (allowPath && value.startsWith('/') && !value.startsWith('//')) return true;
  if (!/^https?:\/\/[^/]/i.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}
