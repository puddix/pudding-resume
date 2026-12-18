import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileBadge, FilePenLine, Github, LayoutTemplate, Link2, Mail, ShieldCheck, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import { fetchFooterSettings } from '../../api/footer';
import { builtInFooterLabels, defaultFooterSettings, isFooterUrl, type FooterSettings } from '../../config/siteSettings';
import { useOutsideClick } from '../../hooks/useOutsideClick';

const exploreIcons: Record<string, LucideIcon> = {
  '/resumes': FilePenLine,
  '/templates': LayoutTemplate,
  '/settings': SlidersHorizontal,
};

function FooterItem({ icon: Icon, label, url }: { icon: LucideIcon; label: string; url?: string }) {
  const content = <><Icon aria-hidden="true" /><span>{label}</span></>;
  if (!url) return <li>{content}</li>;
  if (url.startsWith('/')) return <li><Link className="footer-link" to={url}>{content}</Link></li>;
  return (
    <li>
      <a className="footer-link" href={url} target={url.startsWith('mailto:') ? undefined : '_blank'} rel="noreferrer">
        {content}
      </a>
    </li>
  );
}

function QqGroup({ url }: { url: string }) {
  const { t } = useTranslation('homepage');
  const [qqCodeOpen, setQqCodeOpen] = useState(false);
  const qqCodeId = useId();
  const qqControlRef = useRef<HTMLDivElement>(null);

  useOutsideClick({
    open: qqCodeOpen,
    refs: [qqControlRef],
    onOutsideClick: () => setQqCodeOpen(false),
  });

  useEffect(() => {
    if (!qqCodeOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQqCodeOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [qqCodeOpen]);

  return (
    <div ref={qqControlRef} className="footer-qq">
      <button
        type="button"
        className="footer-link"
        aria-expanded={qqCodeOpen}
        aria-controls={qqCodeOpen ? qqCodeId : undefined}
        onClick={() => setQqCodeOpen(open => !open)}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21.395 15.035a39.518 39.518 0 0 0-.803-2.264l-1.079-2.695c.001-.032.014-.562.014-.836C19.526 4.632 17.351 0 12 0S4.474 4.632 4.474 9.241c0 .274.013.804.014.836L3.409 12.77a39.518 39.518 0 0 0-.803 2.264c-.518 1.517-.828 2.636-.829 2.636-.096.297-.15.614-.15.951 0 1.368 1.174 2.379 2.582 2.379.354 0 .693-.067 1.005-.188.022.158.055.311.099.457.502 1.652 2.438 3.731 6.687 3.731s6.185-2.079 6.687-3.731c.044-.146.077-.299.099-.457.312.121.651.188 1.005.188 1.408 0 2.582-1.011 2.582-2.379 0-.337-.054-.654-.15-.951 0 0-.311-1.119-.829-2.636zM12 14.4c-2.52 0-4.306-1.632-4.306-3.385 0-1.507.912-2.614 2.207-3.139-.426-.319-.829-.795-.955-1.373-.201-.926.287-1.831 1.302-2.416.219-.126.479-.083.615.101.049.068.071.15.062.232-.045.41.141.803.391 1.088.482-.377 1.162-.566 1.899-.566s1.417.189 1.899.566c.25-.285.436-.678.391-1.088-.009-.082.013-.164.062-.232.136-.184.396-.226.615-.101 1.015.585 1.503 1.49 1.302 2.416-.127.579-.53 1.055-.955 1.373 1.296.525 2.207 1.632 2.207 3.139 0 1.753-1.786 3.385-4.306 3.385z" />
        </svg>
        {t('footer.qqGroup')}
      </button>
      {qqCodeOpen && (
        <div id={qqCodeId} className="footer-qq-popover absolute bottom-full left-0 z-50 w-max pb-2">
          <div className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-lg dark:border-white/10 dark:bg-slate-800">
            <p className="text-sm font-medium text-gray-700 dark:text-slate-200">
              {t('footer.qqQrHint')}
            </p>
            <QRCodeSVG value={url} size={144} level="M" marginSize={4} aria-hidden="true" />
          </div>
        </div>
      )}
    </div>
  );
}

export default function Footer() {
  const [settings, setSettings] = useState<FooterSettings | null>(null);

  useEffect(() => {
    let latest = 0;
    const load = async () => {
      if (document.hidden) return;
      const request = ++latest;
      try {
        const footer = await fetchFooterSettings();
        if (request === latest) setSettings(footer);
      } catch {
        if (request === latest) setSettings(current => current ?? defaultFooterSettings);
      }
    };
    void load();
    document.addEventListener('visibilitychange', load);
    return () => {
      latest++;
      document.removeEventListener('visibilitychange', load);
    };
  }, []);

  return settings && <FooterContent settings={settings} />;
}

export function FooterContent({ settings }: { settings: FooterSettings }) {
  const { t } = useTranslation('homepage');
  const links = settings.explore_links.filter(link => isFooterUrl(link.url, true));
  const showGitHub = isFooterUrl(settings.github_url);
  const showQQ = isFooterUrl(settings.qq_group_url);
  const hasSocial = showGitHub || showQQ || settings.email;
  const hasInfo = settings.icp_number || settings.police_number;
  const hasColumns = links.length > 0 || hasSocial || hasInfo;
  if (!hasColumns && !settings.copyright) return null;

  return (
    <footer className="footer-root">
      {hasColumns && (
        <div className="footer-columns">
          {links.length > 0 && (
            <div>
              <h2>{settings.explore_title || t('footer.exploreTitle')}</h2>
              <ul>
                {links.map(({ label, url }, index) => (
                  <FooterItem
                    key={index}
                    icon={exploreIcons[url] ?? Link2}
                    label={label || (builtInFooterLabels[url] ? t(builtInFooterLabels[url]) : url)}
                    url={url}
                  />
                ))}
              </ul>
            </div>
          )}

          {hasSocial && (
            <div>
              <h2>{settings.social_title || t('footer.socialTitle')}</h2>
              <ul>
                {showGitHub && <FooterItem icon={Github} label={settings.github_name || 'GitHub'} url={settings.github_url} />}
                {showQQ && <li><QqGroup url={settings.qq_group_url} /></li>}
                {settings.email && <FooterItem icon={Mail} label={settings.email} url={`mailto:${settings.email.replace(/%/g, '%25')}`} />}
              </ul>
            </div>
          )}

          {hasInfo && (
            <div className="footer-info">
              <h2>{settings.info_title || t('footer.infoTitle')}</h2>
              <ul>
                {settings.icp_number && (
                  <FooterItem
                    icon={FileBadge}
                    label={t('footer.icp', { icp: settings.icp_number })}
                    url={isFooterUrl(settings.icp_url) ? settings.icp_url : undefined}
                  />
                )}
                {settings.police_number && (
                  <FooterItem
                    icon={ShieldCheck}
                    label={t('footer.securityRecord', { record: settings.police_number })}
                    url={isFooterUrl(settings.police_url) ? settings.police_url : undefined}
                  />
                )}
              </ul>
            </div>
          )}
        </div>
      )}
      {settings.copyright && <p className="footer-copyright">{settings.copyright}</p>}
    </footer>
  );
}
