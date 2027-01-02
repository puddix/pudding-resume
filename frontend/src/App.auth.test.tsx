import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';

const header = vi.hoisted(() => vi.fn(() => <nav />));
vi.mock('./components/common/FloatingHeader', () => ({ FloatingHeader: header }));
vi.mock('./pages/HomePage', () => ({ default: () => <div>home</div> }));
vi.mock('./context/AuthContext', () => ({
  AuthProvider: ({ children }: React.PropsWithChildren) => children,
  useAuth: () => ({}),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('matchMedia', () => ({
    matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  header.mockClear();
  history.replaceState(null, '', '/');
});

it.each(['/login', '/en/login', '/register', '/en/register', '/zh-CN/login', '/en-US/login'])(
  'never mounts the site header on a cold load of %s',
  async path => {
    history.replaceState(null, '', path);
    render(<App />);
    await screen.findByRole('dialog');
    expect(header).not.toHaveBeenCalled();
    expect(screen.queryByText('home')).toBeNull();
  },
);

it.each(['/', '/en'])('keeps the site header on %s', async path => {
  history.replaceState(null, '', path);
  render(<App />);
  await screen.findByText('home');
  expect(header).toHaveBeenCalled();
});
