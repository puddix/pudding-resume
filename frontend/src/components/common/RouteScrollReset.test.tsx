import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { RouteScrollReset } from './RouteScrollReset';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each(['/resumes', '/templates', '/templates/category/frontend'])('keeps scroll position while paging through %s', (list) => {
  const scrollTo = vi.fn();
  vi.stubGlobal('scrollTo', scrollTo);
  render(
    <MemoryRouter initialEntries={[list]}>
      <RouteScrollReset />
      <Link to={`${list}/page/2`}>Second</Link>
      <Link to={`${list}/page/3`}>Third</Link>
      <Link to={list}>First</Link>
      <Link to="/profile">Profile</Link>
    </MemoryRouter>,
  );
  scrollTo.mockClear();
  fireEvent.click(screen.getByText('Second'));
  fireEvent.click(screen.getByText('Third'));
  fireEvent.click(screen.getByText('First'));
  expect(scrollTo).not.toHaveBeenCalled();

  fireEvent.click(screen.getByText('Profile'));
  expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 0 });
});
