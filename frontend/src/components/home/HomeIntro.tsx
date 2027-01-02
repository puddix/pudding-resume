import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { PuddingSticker } from '../common/PuddingSticker';
import '../../styles/pages/homepage/intro.css';

// Coordinates relative to the centre of the sticker sheet.
const stickers = [
  [1, -42, -4, 'M-39-30H39Q49-30 49-20V30Q49 40 39 40H-39Q-49 40-49 30V-20Q-49-30-39-30ZM-49-8H49M-29 6L-12 17-29 28M-1 28H24', 'M-30-19h.1'],
  [-45, -27, -12, 'M-27-45H27Q36-45 36-36V36Q36 45 27 45H-27Q-36 45-36 36V-36Q-36-45-27-45ZM-19 1H20M-19 21H11', 'M-19-20H20'],
  [-38, 1, 9, 'M-20-37L-26 37M22-37L16 37M-40-14H41M-41 14H40'],
  [-67, 9, -15, 'M-34-33H-49V33H-34M34-33H49V33H34M-11-21H-22V21H-11M11-21H22V21H11', 'M0 0h.1'],
  [-31, 30, 9, 'M0-45L13-14 46-13 21 9 29 41 0 24-29 41-21 9-46-13-13-14Z'],
  [46, -27, 14, 'M9-48L-23-1H-2L-9 48 24-3H4Z', 'M2-26L-11-7H0Z'],
  [39, 0, 8, 'M-39-16Q-39-24-30-24H22Q31-24 31-16V26Q31 38 19 38H-27Q-39 38-39 26ZM31-8H40Q51-8 48 5T31 17M-18-34Q-9-43-18-53M7-34Q16-43 7-53M-14 8Q-5 24 5 8M-17-1h.1M8-1h.1', 'M-25 9h.1M16 9h.1'],
  [66, 8, -15, 'M-26-46L26-1H6L22 28 6 37-10 8-28 24Z', 'M-13-16h.1'],
  [30, 30, -9, 'M0 0L-32-23M0 0L35-22M0 0V36M-19-23a13 13 0 1 1-26 0 13 13 0 1 1 26 0M48-22a13 13 0 1 1-26 0 13 13 0 1 1 26 0M13 36a13 13 0 1 1-26 0 13 13 0 1 1 26 0', 'M0 0h.1'],
] as const;

export default function HomeIntro({ finish }: { finish: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const [coverVisible, setCoverVisible] = useState(true);

  useLayoutEffect(() => {
    const root = layer.current!;
    const art = root.parentElement!.querySelector('.paper-art')!;
    function placeMascot() {
      const { left, top, width, height } = art.getBoundingClientRect();
      const source = root.querySelector<HTMLElement>('.intro-mascot')!;
      // Both rectangles move with the scroll container, including during resize.
      const bounds = root.getBoundingClientRect();
      root.style.setProperty('--dx', (left + width / 2 - bounds.left - bounds.width / 2) + 'px');
      root.style.setProperty('--dy', (top + height / 2 - bounds.top - bounds.height / 2) + 'px');
      root.style.setProperty('--zoom', String(width / source.offsetWidth));
    }
    placeMascot();
    const observer = new ResizeObserver(placeMascot);
    observer.observe(root);
    observer.observe(art.parentElement!);
    // Allow for slow first paints, but recover if animation events never arrive.
    const timeout = window.setTimeout(finish, 6000);
    return () => {
      window.clearTimeout(timeout);
      observer.disconnect();
    };
  }, [finish]);

  return (
    <div
      className="home-intro"
      aria-hidden="true"
      ref={layer}
      data-cover={coverVisible || undefined}
      onAnimationEnd={event => {
        if (event.animationName === 'intro-fade') setCoverVisible(false);
        if (event.animationName === 'pudding-land') finish();
      }}
    >
      <div className="intro-sheet">
        {stickers.map(([x, y, angle, path, highlight], i) => (
          <svg key={path} viewBox="-75 -75 150 150" style={{
            '--x': x + 'cqw', '--y': y + 'cqw', '--angle': angle + 'deg',
            '--spin': i % 2 ? -1 : 1, '--delay': (i % 5) * 42 + 'ms',
          } as CSSProperties}>
            <path d={path} fill="currentColor" stroke="currentColor" strokeWidth="35" />
            <path d={path} fill={i === 4 ? '#f4b44e' : 'currentColor'} stroke="#302e2b" strokeWidth="7" />
            {highlight && <path d={highlight} fill="#f4b44e" stroke="#eda438" strokeWidth={i === 8 ? 22 : i === 3 ? 13 : 7} />}
          </svg>
        ))}
        {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ rotate: (i * 36 + 10) + 'deg' }} />)}
        <div className="intro-mascot"><PuddingSticker /></div>
      </div>
    </div>
  );
}
