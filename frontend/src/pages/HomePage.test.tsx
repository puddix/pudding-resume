import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import '../utils/i18n';
import HomePage from './HomePage';

vi.mock('../components/common/FloatingHeader', () => ({ FloatingHeader: () => null }));
vi.mock('../components/home/Footer', () => ({ default: () => null }));
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('shows the new headline without the intro for reduced motion and opens templates', () => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: true }));
  const { container } = render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/templates" element={<h1>Templates</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: /让每一段经历，\s*都值得被看见。/ })).toBeTruthy();
  expect(container.querySelector('.home-intro')).toBeNull();
  const layers = container.querySelectorAll<HTMLImageElement>('.paper-art .pudding-sticker img');
  expect(layers.length).toBeGreaterThan(0);
  layers.forEach(layer => expect(layer.draggable).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: '浏览简历模板' }));
  expect(screen.getByRole('heading', { name: 'Templates' })).toBeTruthy();
});

it('keeps the intro playing through clicks, scrolling, touch and keyboard input', () => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  const { container } = render(<MemoryRouter><HomePage /></MemoryRouter>);
  expect(container.querySelectorAll('.home-intro svg')).toHaveLength(9);
  const intro = container.querySelector('.home-intro')!;
  fireEvent.click(intro);
  fireEvent.wheel(window);
  fireEvent.scroll(window);
  fireEvent.touchMove(window);
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(container.querySelector('.home-intro')).toBe(intro);
});

it('unlocks the page after the cover fades while the mascot is still landing', () => {
  vi.useFakeTimers();
  try {
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
    const { container } = render(<MemoryRouter><HomePage /></MemoryRouter>);
    const intro = container.querySelector('.home-intro')!;
    expect(intro.hasAttribute('data-cover')).toBe(true);
    act(() => vi.advanceTimersByTime(2850));
    fireEvent(intro, Object.assign(new Event('animationend', { bubbles: true }), {
      animationName: 'intro-fade',
    }));
    expect(intro.hasAttribute('data-cover')).toBe(false);
    expect(container.querySelector('.home-intro')).toBe(intro);
    expect(container.querySelector('.paper-art')?.hasAttribute('data-intro')).toBe(true);
    fireEvent(container.querySelector('.intro-mascot')!, Object.assign(new Event('animationend', { bubbles: true }), {
      animationName: 'pudding-land',
    }));
    expect(container.querySelector('.home-intro')).toBeNull();
    expect(container.querySelector('.paper-art')?.hasAttribute('data-intro')).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

it.each(['/login', '/en/register', '/#hero-section'])('skips the intro on %s', path => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  const { container } = render(<MemoryRouter initialEntries={[path]}><HomePage /></MemoryRouter>);
  expect(container.querySelector('.home-intro')).toBeNull();
});
