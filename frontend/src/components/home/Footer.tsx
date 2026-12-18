import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileBadge, FilePenLine, Github, LayoutTemplate, Mail, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import { beian, socialLinks } from '../../config/siteSettings';
import { useOutsideClick } from '../../hooks/useOutsideClick';

const exploreLinks = [
  { label: 'footer.product.start', to: '/resumes', Icon: FilePenLine },
  { label: 'footer.product.templates', to: '/templates', Icon: LayoutTemplate },
  { label: 'footer.product.settings', to: '/settings', Icon: SlidersHorizontal },
] as const;

type QqCodeState = 'closed' | 'preview' | 'pinned';

function QqGroup({ url }: { url: string }) {
  const { t } = useTranslation('homepage');
  const [qqCodeState, setQqCodeState] = useState<QqCodeState>('closed');
  const qqCodeOpen = qqCodeState !== 'closed';
  const qqCodeId = useId();
  const qqControlRef = useRef<HTMLDivElement>(null);

  useOutsideClick({
    open: qqCodeOpen,
    refs: [qqControlRef],
    onOutsideClick: () => setQqCodeState('closed'),
  });

  useEffect(() => {
    if (!qqCodeOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQqCodeState('closed');
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [qqCodeOpen]);

  return (
    <div
      ref={qqControlRef}
      className="footer-qq"
      onPointerEnter={event => {
        if (event.pointerType === 'mouse') {
          setQqCodeState(state => state === 'closed' ? 'preview' : state);
        }
      }}
      onPointerLeave={event => {
        if (event.pointerType === 'mouse') {
          setQqCodeState(state => state === 'preview' ? 'closed' : state);
        }
      }}
    >
      <button
        type="button"
        className="footer-link"
        aria-expanded={qqCodeOpen}
        aria-controls={qqCodeOpen ? qqCodeId : undefined}
        onClick={() => setQqCodeState(state => state === 'pinned' ? 'closed' : 'pinned')}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21.395 15.035a39.518 39.518 0 0 0-.803-2.264l-1.079-2.695c.001-.032.014-.562.014-.836C19.526 4.632 17.351 0 12 0S4.474 4.632 4.474 9.241c0 .274.013.804.014.836L3.409 12.77a39.518 39.518 0 0 0-.803 2.264c-.518 1.517-.828 2.636-.829 2.636-.096.297-.15.614-.15.951 0 1.368 1.174 2.379 2.582 2.379.354 0 .693-.067 1.005-.188.022.158.055.311.099.457.502 1.652 2.438 3.731 6.687 3.731s6.185-2.079 6.687-3.731c.044-.146.077-.299.099-.457.312.121.651.188 1.005.188 1.408 0 2.582-1.011 2.582-2.379 0-.337-.054-.654-.15-.951 0 0-.311-1.119-.829-2.636zM12 14.4c-2.52 0-4.306-1.632-4.306-3.385 0-1.507.912-2.614 2.207-3.139-.426-.319-.829-.795-.955-1.373-.201-.926.287-1.831 1.302-2.416.219-.126.479-.083.615.101.049.068.071.15.062.232-.045.41.141.803.391 1.088.482-.377 1.162-.566 1.899-.566s1.417.189 1.899.566c.25-.285.436-.678.391-1.088-.009-.082.013-.164.062-.232.136-.184.396-.226.615-.101 1.015.585 1.503 1.49 1.302 2.416-.127.579-.53 1.055-.955 1.373 1.296.525 2.207 1.632 2.207 3.139 0 1.753-1.786 3.385-4.306 3.385z" />
        </svg>
        {t('footer.qqGroup')}
      </button>
      {qqCodeOpen && (
        <div id={qqCodeId} className="absolute bottom-full right-0 z-50 w-max pb-2 sm:left-0 sm:right-auto">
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
  const { t } = useTranslation('homepage');
  const github = socialLinks.find(link => link.platform === 'github');
  const qq = socialLinks.find(link => link.platform === 'qq');
  const email = socialLinks.find(link => link.platform === 'email');

  return (
    <footer className="footer-root">
      <div className="footer-columns">
        <div>
          <h2>{t('footer.exploreTitle')}</h2>
          <ul>
            {exploreLinks.map(({ label, to, Icon }) => (
              <li key={to}>
                <Link className="footer-link" to={to}>
                  <Icon aria-hidden="true" />
                  {t(label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2>{t('footer.socialTitle')}</h2>
          <ul>
            {github?.url && (
              <li>
                <a className="footer-link" href={github.url} target="_blank" rel="noreferrer">
                  <Github aria-hidden="true" />
                  {github.name}
                </a>
              </li>
            )}
            {qq?.url && <li><QqGroup url={qq.url} /></li>}
            {email?.url && (
              <li>
                <a className="footer-link" href={email.url}>
                  <Mail aria-hidden="true" />
                  <span>{email.url.replace(/^mailto:/i, '')}</span>
                </a>
              </li>
            )}
          </ul>
        </div>

        {(beian.icp_number || beian.police_number) && (
          <div className="footer-info">
            <h2>{t('footer.infoTitle')}</h2>
            <ul>
              {beian.icp_number && (
                <li>
                  <FileBadge aria-hidden="true" />
                  {t('footer.icp', { icp: beian.icp_number })}
                </li>
              )}
              {beian.police_number && (
                <li>
                  <ShieldCheck aria-hidden="true" />
                  {t('footer.securityRecord', { record: beian.police_number })}
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <p className="footer-copyright">{beian.copyright || t('footer.copyright')}</p>
    </footer>
  );
}
