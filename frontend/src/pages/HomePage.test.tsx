import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import '../utils/i18n';
import HomePage from './HomePage';

vi.mock('../components/common/FloatingHeader', () => ({ FloatingHeader: () => null }));
vi.mock('../components/home/Footer', () => ({ default: () => null }));
const loadHero = vi.hoisted(() => vi.fn(() => { throw new Error('Animation offline'); }));
vi.mock('../components/home/ThreeHeroArt', loadHero);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('skips animation downloads for reduced motion and keeps navigation usable if the animation fails', async () => {
  const motion = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal('matchMedia', () => motion);
  vi.stubGlobal('WebGL2RenderingContext', class {});
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/templates" element={<h1>Templates</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: '布丁简历' })).toBeTruthy();
  expect(loadHero).not.toHaveBeenCalled();

  act(() => {
    motion.matches = false;
    motion.dispatchEvent(Object.assign(new Event('change'), { matches: false }));
  });
  await waitFor(() => expect(warn).toHaveBeenCalledWith('Could not load the homepage animation', expect.any(Error)));
  expect(loadHero).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: '查看简历模板' }));
  expect(screen.getByRole('heading', { name: 'Templates' })).toBeTruthy();
});
