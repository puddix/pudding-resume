const DEFAULT_GUTTER_BACKGROUND =
  'color-mix(in srgb, var(--bg-page) 65%, rgb(2 6 23) 35%)';

interface ModalScrollLockOptions {
  gutterBackground?: string;
  preserveScrollbarGutter?: boolean;
}

export function lockModalScroll({
  gutterBackground = DEFAULT_GUTTER_BACKGROUND,
  preserveScrollbarGutter = false,
}: ModalScrollLockOptions = {}) {
  const root = document.documentElement;
  const body = document.body;
  const previousBodyOverflow = body.style.overflow;
  const previousBodyOverscroll = body.style.overscrollBehavior;
  const previousBodyPaddingRight = body.style.paddingRight;
  const previousRootOverscroll = root.style.overscrollBehavior;
  const previousScrollbarWidth = root.style.getPropertyValue('--modal-scrollbar-width');
  const previousGutterBackground = root.style.getPropertyValue('--modal-scroll-gutter-background');
  const alreadyLocked = root.classList.contains('modal-scroll-lock');
  const alreadyWithoutGutter = root.classList.contains('modal-scroll-lock--no-gutter');
  const documentScrollAlreadyLocked =
    root.classList.contains('admin-route-fullscreen') ||
    root.classList.contains('resume-route-fullscreen') ||
    body.classList.contains('admin-route-fullscreen') ||
    body.classList.contains('resume-route-fullscreen');
  const canPreserveScrollbarGutter = preserveScrollbarGutter &&
    typeof globalThis.CSS?.supports === 'function' &&
    CSS.supports('scrollbar-gutter: stable');
  // Measure before locking. A classic scrollbar or `scrollbar-gutter: stable`
  // occupies this part of the viewport, and fixed overlays cannot paint it.
  const viewportScrollbarWidth = Math.max(0, window.innerWidth - root.clientWidth);
  const scrollbarWidth = canPreserveScrollbarGutter || documentScrollAlreadyLocked
    ? 0
    : viewportScrollbarWidth;

  root.style.setProperty('--modal-scrollbar-width', `${scrollbarWidth}px`);
  root.style.setProperty('--modal-scroll-gutter-background', gutterBackground);
  root.classList.add('modal-scroll-lock');
  if (!canPreserveScrollbarGutter) {
    root.classList.add('modal-scroll-lock--no-gutter');
  }
  body.style.overflow = 'hidden';
  body.style.overscrollBehavior = 'none';
  if (scrollbarWidth > 0) {
    const currentPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
    body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;
  }
  root.style.overscrollBehavior = 'none';

  return () => {
    if (!alreadyLocked) root.classList.remove('modal-scroll-lock');
    if (!alreadyWithoutGutter) root.classList.remove('modal-scroll-lock--no-gutter');
    body.style.overflow = previousBodyOverflow;
    body.style.overscrollBehavior = previousBodyOverscroll;
    body.style.paddingRight = previousBodyPaddingRight;
    root.style.overscrollBehavior = previousRootOverscroll;

    if (previousScrollbarWidth) {
      root.style.setProperty('--modal-scrollbar-width', previousScrollbarWidth);
    } else {
      root.style.removeProperty('--modal-scrollbar-width');
    }

    if (previousGutterBackground) {
      root.style.setProperty('--modal-scroll-gutter-background', previousGutterBackground);
    } else {
      root.style.removeProperty('--modal-scroll-gutter-background');
    }
  };
}
