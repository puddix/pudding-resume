import '../styles/pages/homepage/paper.css';
import { lazy, Suspense, useRef, type ComponentType } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Bot,
  ChevronsDown,
  Download,
  Eye,
  FileText,
  LayoutGrid,
  LayoutTemplate,
  Sparkles,
} from 'lucide-react';
import { FloatingHeader } from '../components/common/FloatingHeader';
import Footer from '../components/home/Footer';
import { OfferSection } from '../components/home/OfferSection';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { DEFAULT_LOCALE, getLocaleFromPath, getDefaultLocalePath } from '../utils/localePath';

// The CSS artwork remains visible until the canvas draws its first frame.
const ThreeHeroArt = lazy<ComponentType>(() => import('../components/home/ThreeHeroArt').catch(error => {
  console.warn('Could not load the homepage animation', error);
  return { default: () => null };
}));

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
  const capabilitiesRef = useRef<HTMLElement>(null);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const currentLocale = getLocaleFromPath(location.pathname) || DEFAULT_LOCALE;
  const features = t('features.items', { returnObjects: true }) as FeatureItem[];
  const steps = t('steps.items', { returnObjects: true }) as FeatureItem[];

  const handleStart = () => navigate('/resumes');
  const openTemplates = () => navigate('/templates');
  const scrollToFeatures = () => {
    const section = capabilitiesRef.current;
    if (!section) return;
    section.focus({ preventScroll: true });
    section.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'start' });
  };

  return (
    <div className="homepage-root min-h-screen [overflow-x:clip] bg-[var(--homepage-paper)] text-gray-950 transition-colors duration-300 dark:text-slate-50">
      <FloatingHeader homePath={getDefaultLocalePath(currentLocale)} variant="landing" />

      <main>
        <section id="hero-section" className="paper-hero">
          <div className="paper-stage">
            <div className="paper-art" aria-hidden="true">
              {!reducedMotion && window.WebGL2RenderingContext && (
                <Suspense fallback={null}><ThreeHeroArt /></Suspense>
              )}
            </div>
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
          <button type="button" className="paper-next" onClick={scrollToFeatures} aria-label={t('hero.exploreFeatures')}>
            <ChevronsDown size={24} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </section>

        <section
          ref={capabilitiesRef}
          id="capabilities-section"
          className="homepage-capabilities"
          tabIndex={-1}
          aria-labelledby="capabilities-title"
        >
          <div className="homepage-section-inner">
            <div className="homepage-section-heading">
              <h2 id="capabilities-title">{t('features.heading')}</h2>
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
          <div className="homepage-section-inner">
            <div className="homepage-workflow-heading">
              <div>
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
          </div>
        </section>
        <OfferSection onStart={handleStart} />
      </main>

      <Footer />
    </div>
  );
}
