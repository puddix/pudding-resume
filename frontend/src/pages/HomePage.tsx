import '../styles/pages/homepage/paper.css';
import { useCallback, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { PuddingSticker } from '../components/common/PuddingSticker';
import HomeIntro from '../components/home/HomeIntro';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Heart, LayoutTemplate } from 'lucide-react';
import Footer from '../components/home/Footer';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { stripLocalePrefix } from '../utils/localePath';

export default function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation('homepage');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const navigation = useNavigationType();
  const [intro, setIntro] = useState(() => !reducedMotion && navigation === 'POP'
    && !location.hash && stripLocalePrefix(location.pathname) === '/' && !window.scrollY);
  const finishIntro = useCallback(() => setIntro(false), []);
  const showingIntro = intro && !reducedMotion && navigation === 'POP';

  const handleStart = () => navigate('/resumes');
  const openTemplates = () => navigate('/templates');

  return (
    <main className="overflow-x-hidden">
      {showingIntro && <HomeIntro finish={finishIntro} />}
      <section id="hero-section" className="paper-hero">
        <div className="paper-stage">
          <div className="paper-title">
            <h1>{t('hero.heading1')}<wbr />{t('hero.heading2')}</h1>
            <div className="paper-art" aria-hidden="true" data-intro={showingIntro || undefined}>
              <PuddingSticker />
            </div>
          </div>
          <div className="paper-letter">
            <p className="paper-byline"><Heart size={15} fill="currentColor" aria-hidden="true" />{t('hero.about')}</p>
            <p className="paper-story">{t('hero.subtitle')}</p>
            <p className="paper-signature">{t('hero.signature')}</p>
          </div>
          <div className="paper-actions">
            <button type="button" onClick={handleStart}>
              {t('hero.ctaPrimary')} <ArrowUpRight aria-hidden="true" />
            </button>
            <button type="button" onClick={openTemplates}>
              <LayoutTemplate aria-hidden="true" /> {t('hero.ctaSecondary')}
            </button>
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
