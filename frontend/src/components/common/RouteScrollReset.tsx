import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

export function RouteScrollReset() {
  const { pathname, hash } = useLocation();
  // Page changes within a list share the same scroll container.
  const scrollPath = pathname.replace(/^\/(resumes|templates(?:\/category\/[^/]+)?)\/page\/\d+\/?$/, '/$1');

  useLayoutEffect(() => {
    if (hash || scrollPath === '/settings') return;
    const scrollTarget = document.querySelector('.app-layout > main') ?? window;
    scrollTarget.scrollTo({ left: 0, top: 0 });
  }, [scrollPath, hash]);

  return null;
}
