import '../styles/pages/homepage/paper.css';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  ArrowDown,
  ArrowUpRight,
  Bot,
  Download,
  Eye,
  FileText,
  LayoutGrid,
  LayoutTemplate,
  Sparkles,
} from 'lucide-react';
import { FloatingHeader } from '../components/common/FloatingHeader';
import Footer from '../components/home/Footer';
import { ThreeHeroArt } from '../components/home/ThreeHeroArt';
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

  return (
    <div className="homepage-root min-h-screen [overflow-x:clip] bg-[var(--bg-page)] text-gray-950 transition-colors duration-300 dark:text-slate-50">
      <FloatingHeader homePath={getDefaultLocalePath(currentLocale)} variant="landing" />

      <main>
        <section id="hero-section" className="paper-hero">
          <div className="paper-stage">
            <div className="paper-art" aria-hidden="true"><ThreeHeroArt /></div>
            <h1 data-locale={currentLocale} aria-label={t('brand.fullName')}>
              {Array.from(t('brand.fullName')).map((char, i) => (
                <span key={i} style={{ animationDelay: `${i * 40}ms` }}>{char}</span>
              ))}
            </h1>
            <p>{t('hero.subtitle')}</p>
            <div className="paper-actions">
              <button type="button" onClick={handleStart}>
                {t('hero.ctaPrimary')} <ArrowRight aria-hidden="true" />
              </button>
              <button type="button" onClick={openTemplates}>
                <LayoutTemplate aria-hidden="true" /> {t('hero.ctaSecondary')}
              </button>
            </div>
          </div>
          <a className="paper-next" href="#capabilities-section"><ArrowDown size={18} />{t('features.heading')}</a>
        </section>

        <section id="capabilities-section" className="homepage-capabilities">
          <div className="homepage-section-inner">
            <div className="homepage-section-heading">
              <img src="/pudding-flight.webp" alt="" width="112" />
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
                <img src="/pudding-run.webp" alt="" width="112" />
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
