import { useEffect, useRef } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import * as THREE from 'three';
import '../../styles/pages/homepage/offer.css';

function dropConfetti(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true });
  if (!context) return;

  const { clientWidth: width, clientHeight: height } = canvas;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  const camera = new THREE.OrthographicCamera(0, width, height, 0, 1, 100);
  camera.position.z = 50;
  const scene = new THREE.Scene();
  const count = Math.min(52, Math.ceil(width / 22));
  const paper = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(7, 14),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    count,
  );
  const colors = [0x3156ff, 0xffbe2e, 0xff8544];
  const pieces = Array.from({ length: count }, (_, i) => {
    paper.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    return {
      x: width * (i + Math.random()) / count,
      speed: 0.6 + Math.random() * 0.4,
      delay: Math.random() * 0.65,
      spin: Math.random() * 6,
    };
  });
  scene.add(paper);
  const pose = new THREE.Object3D();
  let frame = 0;
  const start = performance.now();
  function dispose() {
    cancelAnimationFrame(frame);
    frame = 0;
    paper.dispose();
    paper.geometry.dispose();
    paper.material.dispose();
    renderer.dispose();
  }
  function fall(now: number) {
    const elapsed = (now - start) / 1000;
    pieces.forEach(({ x, speed, delay, spin }, i) => {
      const t = Math.max(0, elapsed - delay);
      pose.position.set(
        x + 32 * Math.sin(t * 3 + spin),
        height + 14 - (height + 28) * speed * t * (0.29 + 0.12 * t),
        0,
      );
      pose.rotation.set(t * 4 + spin, t * spin, t * 3 + spin);
      pose.updateMatrix();
      paper.setMatrixAt(i, pose.matrix);
    });
    paper.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
    if (elapsed < 3.6) frame = requestAnimationFrame(fall);
    else dispose();
  }
  frame = requestAnimationFrame(fall);
  return () => { if (frame) dispose(); };
}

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
    let stop: (() => void) | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      jump();
      stop = dropConfetti(target);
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
