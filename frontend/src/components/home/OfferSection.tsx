import { useEffect, useRef } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import '../../styles/pages/homepage/offer.css';

export function OfferSection({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation('homepage');
  const canvas = useRef<HTMLCanvasElement>(null);
  const mascot = useRef<HTMLDivElement>(null);
  const jump = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    mascot.current?.animate([
      { transform: 'translateY(0)' },
      { transform: 'translateY(-12%) rotate(-6deg)', offset: 0.4 },
      { transform: 'translateY(0) rotate(2deg)', offset: 0.8 },
      { transform: 'translateY(0)' },
    ], { duration: 610, easing: 'ease-out' });
  };

  useEffect(() => {
    const target = canvas.current;
    if (!target || !window.IntersectionObserver) return;
    if (window.location.hash === '#offer-section') {
      target.closest('section')?.scrollIntoView();
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let stop: (() => void) | undefined;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (reducedMotion.matches) return;
      jump();
      if (!window.WebGL2RenderingContext) return;
      try {
        const { dropConfetti } = await import('./dropConfetti');
        if (canvas.current === target && !reducedMotion.matches) {
          stop = dropConfetti(target);
        }
      } catch (error) {
        console.warn('Could not start the confetti animation', error);
      }
    }, { threshold: 0.4 });
    observer.observe(target);
    return () => {
      observer.disconnect();
      stop?.();
    };
  }, []);

  return (
    <section className="offer-section" id="offer-section" aria-labelledby="offer-title">
      <canvas ref={canvas} aria-hidden="true" />
      <div className="offer-scene">
        <div ref={mascot} className="offer-mascot">
          <img alt="" src="/pudding-offer.webp" />
        </div>
        <div className="offer-copy">
          <h2 id="offer-title">
            <Trans t={t} i18nKey="offer.heading" components={{ mark: <mark /> }} />
          </h2>
          <p>{t('offer.subtitle')}</p>
          <div className="paper-actions">
            <button type="button" onMouseEnter={jump} onFocus={jump} onClick={onStart}>
              {t('hero.ctaPrimary')} <ArrowUpRight aria-hidden="true" />
            </button>
          </div>
        </div>
        <img className="offer-envelope" alt="" src="/offer-envelope.webp" />
      </div>
    </section>
  );
}
