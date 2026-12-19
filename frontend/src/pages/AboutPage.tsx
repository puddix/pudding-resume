import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FloatingHeader } from '../components/common/FloatingHeader';
import {
  DEFAULT_LOCALE,
  getDefaultLocalePath,
  getLocaleFromPath,
  isSupportedLocale,
} from '../utils/localePath';

export default function AboutPage() {
  const location = useLocation();
  const { i18n } = useTranslation();
  const currentLocale = getLocaleFromPath(location.pathname)
    || (isSupportedLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE);
  const message = currentLocale === 'en-US'
    ? 'This person is lazy and left nothing here.'
    : '这个人很懒，什么也没留下';

  return (
    <div className="app-layout bg-[var(--bg-page)] text-gray-950 transition-colors duration-300 dark:text-slate-50">
      <FloatingHeader homePath={getDefaultLocalePath(currentLocale)} />

      <main className="flex items-center justify-center px-6 pt-[var(--app-header-height)]">
        <p className="text-center text-base text-gray-400 dark:text-slate-500">
          {message}
        </p>
      </main>
    </div>
  );
}
