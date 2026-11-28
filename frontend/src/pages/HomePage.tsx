import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Download,
  Eye,
  FileText,
  LayoutGrid,
  LayoutTemplate,
  Sparkles,
} from 'lucide-react';
import { NavbarAuth } from '../components/auth/NavbarAuth';
import LogoIcon from '../components/common/LogoIcon';
import { TopNavLinks } from '../components/common/TopNavLinks';
import Footer from '../components/home/Footer';
import { DEFAULT_LOCALE, getLocaleFromPath, getDefaultLocalePath } from '../utils/localePath';

type FeatureItem = {
  title: string;
  desc: string;
};

const featureIcons = [Sparkles, LayoutTemplate, Eye, Download, LayoutGrid, Bot];
const stepIcons = [LayoutTemplate, FileText, Sparkles, Download];

export default function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation('homepage');
  const currentLocale = getLocaleFromPath(location.pathname) || DEFAULT_LOCALE;
  const features = t('features.items', { returnObjects: true }) as FeatureItem[];
  const steps = t('steps.items', { returnObjects: true }) as FeatureItem[];

  const handleStart = () => navigate('/resumes');
  const openTemplates = () => navigate('/templates');

  const heroStats = [
    { value: 'A4', label: t('hero.trustBadge1') },
    { value: 'AI+', label: t('hero.trustBadge2') },
    { value: 'PDF+', label: t('hero.trustBadge3') },
  ];

  return (
    <div className="homepage-root min-h-screen [overflow-x:clip] bg-[var(--bg-page)] text-gray-950 transition-colors duration-300 dark:text-slate-50">
      <header className="homepage-header fixed inset-x-0 top-0 z-50 pointer-events-none">
        <div className="homepage-nav-shell pointer-events-auto relative mx-auto flex items-center justify-between gap-3 px-3 sm:px-4">
          <LogoIcon asBrand onClick={() => navigate(getDefaultLocalePath(currentLocale))} />
          <TopNavLinks />
          <NavbarAuth />
        </div>
      </header>

      <main>
        <section id="hero-section" className="homepage-hero hero-shell relative isolate overflow-hidden">
          <div className="homepage-hero-grid absolute inset-0" aria-hidden="true" />
          <div className="homepage-hero-glow absolute inset-0" aria-hidden="true" />

          <div className="homepage-orbit" aria-hidden="true">
            <span className="homepage-orbit__halo" />
            <span className="homepage-orbit__track homepage-orbit__track--outer" />
            <span className="homepage-orbit__track homepage-orbit__track--middle" />
            <span className="homepage-orbit__track homepage-orbit__track--inner" />
            <span className="homepage-orbit__arc homepage-orbit__arc--one" />
            <span className="homepage-orbit__arc homepage-orbit__arc--two" />
            <span className="homepage-orbit__dot homepage-orbit__dot--one" />
            <span className="homepage-orbit__dot homepage-orbit__dot--two" />
          </div>

          <div className="homepage-hero-title-wrap">
            <h1
              className="homepage-hero-title hero-heading animate-fade-in-up"
              data-locale={currentLocale}
              style={{ animationDelay: '0.08s' }}
            >
              {t('brand.fullName')}
            </h1>
          </div>

          <div className="homepage-hero-bottom">
            <p className="homepage-hero-note animate-fade-in-up" style={{ animationDelay: '0.16s' }}>
              {t('hero.subtitle')}
            </p>

            <div className="homepage-hero-stats animate-fade-in-up" style={{ animationDelay: '0.24s' }} aria-label={t('hero.badge')}>
              {heroStats.map(({ value, label }) => (
                <div key={label} className="homepage-hero-stat">
                  <strong>{value}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>

            <div className="homepage-hero-actions animate-fade-in-up" style={{ animationDelay: '0.32s' }}>
              <button type="button" onClick={openTemplates} className="homepage-secondary-button">
                <LayoutTemplate aria-hidden="true" />
                <span>{t('hero.ctaSecondary')}</span>
              </button>
              <button type="button" onClick={handleStart} className="homepage-primary-button group">
                <span>{t('hero.ctaPrimary')}</span>
                <ArrowRight aria-hidden="true" className="transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </div>
        </section>

        <section className="homepage-signal-section" aria-label={t('features.heading')}>
          <div className="homepage-signal-heading">
            <span>RESUME WORKFLOW SIGNALS</span>
            <strong>{t('features.subtitle')}</strong>
          </div>
          <div className="homepage-signal-viewport">
            <div className="homepage-signal-track">
              {[...features, ...features].map((feature, index) => (
                <div key={`${feature.title}-${index}`} className="homepage-signal-card" aria-hidden={index >= features.length}>
                  <span>{String((index % features.length) + 1).padStart(2, '0')}</span>
                  <strong>{feature.title}</strong>
                  <i>ONLINE</i>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="capabilities-section" className="homepage-capabilities">
          <div className="homepage-section-inner">
            <div className="homepage-section-heading">
              <p>CORE CAPABILITIES</p>
              <h2>{t('features.heading')}</h2>
              <span>{t('features.subtitle')}</span>
            </div>

            <div className="homepage-feature-list">
              {features.map((feature, index) => {
                const Icon = featureIcons[index] ?? Sparkles;
                return (
                  <article key={feature.title} className="homepage-feature-row">
                    <span className="homepage-feature-number">{String(index + 1).padStart(2, '0')}</span>
                    <div>
                      <h3>{feature.title}</h3>
                      <p>{feature.desc}</p>
                    </div>
                    <span className="homepage-feature-icon" aria-hidden="true">
                      <Icon />
                    </span>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="workflow-section" className="homepage-workflow">
          <div className="homepage-workflow-grid" aria-hidden="true" />
          <div className="homepage-section-inner relative">
            <div className="homepage-workflow-heading">
              <div>
                <p>FOUR-STEP RESUME SYSTEM</p>
                <h2>{t('steps.heading')}</h2>
              </div>
              <span>{t('steps.subtitle')}</span>
            </div>

            <div className="homepage-step-grid">
              {steps.map((step, index) => {
                const Icon = stepIcons[index] ?? Sparkles;
                return (
                  <article key={step.title} className="homepage-step-card">
                    <div className="homepage-step-card__top">
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      <Icon aria-hidden="true" />
                    </div>
                    <h3>{step.title}</h3>
                    <p>{step.desc}</p>
                  </article>
                );
              })}
            </div>

            <div className="homepage-final-cta">
              <div>
                <span>{t('hero.badge')}</span>
                <h2>{t('hero.heading2')}</h2>
              </div>
              <button type="button" onClick={handleStart} className="homepage-final-cta__button group">
                {t('hero.ctaPrimary')}
                <ArrowUpRight aria-hidden="true" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
