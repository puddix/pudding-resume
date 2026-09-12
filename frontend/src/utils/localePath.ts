import type { SupportedLanguage } from './localSettings';

export const SUPPORTED_LOCALES = ['zh-CN', 'en-US'] as const;
export const DEFAULT_LOCALE: SupportedLanguage = 'zh-CN';

const PUBLIC_LOCALE_PATHS = new Set(['', '/', '/login', '/register']);

export function isSupportedLocale(value: unknown): value is SupportedLanguage {
  return typeof value === 'string' && SUPPORTED_LOCALES.includes(value as SupportedLanguage);
}

export function getLocaleFromPath(pathname: string): SupportedLanguage | null {
  const firstSegment = pathname.split('/').filter(Boolean)[0];
  if (firstSegment === 'en') return 'en-US';
  if (isSupportedLocale(firstSegment)) return firstSegment;
  return PUBLIC_LOCALE_PATHS.has(pathname.replace(/\/$/, '')) ? DEFAULT_LOCALE : null;
}

export function stripLocalePrefix(pathname: string): string {
  return pathname.replace(/^\/(?:zh-CN|en-US|en)(?=\/|$)/, '') || '/';
}

export function withLocalePrefix(pathname: string, locale: SupportedLanguage): string {
  const stripped = stripLocalePrefix(pathname);
  const cleanPath = stripped.startsWith('/') ? stripped : `/${stripped}`;
  if (locale === DEFAULT_LOCALE) return cleanPath;
  return cleanPath === '/' ? '/en' : `/en${cleanPath}`;
}

export function replaceLocaleInPath(pathname: string, locale: SupportedLanguage): string {
  return withLocalePrefix(pathname, locale);
}

export function replaceLocaleInUrl(
  pathname: string,
  search: string,
  hash: string,
  locale: SupportedLanguage,
): string {
  return `${replaceLocaleInPath(pathname, locale)}${search}${hash}`;
}

export function isPublicLocalePath(pathname: string): boolean {
  return PUBLIC_LOCALE_PATHS.has(stripLocalePrefix(pathname).replace(/\/$/, ''));
}

export function getDefaultLocalePath(locale: SupportedLanguage): string {
  return withLocalePrefix('/', locale);
}
