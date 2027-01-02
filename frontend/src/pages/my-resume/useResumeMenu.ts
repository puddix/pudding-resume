import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const GAP = 8;
const PADDING = 12;
const FLIP_BUFFER = 16;

type Side = 'top' | 'bottom';

export function calculateResumePopoverPosition(
  anchor: Pick<DOMRect, 'top' | 'right' | 'bottom'>,
  viewport: { width: number; height: number; offsetLeft?: number; offsetTop?: number },
  size: { width: number; height: number },
  previous?: Side,
) {
  const { offsetLeft = 0, offsetTop = 0 } = viewport;
  const above = Math.max(0, anchor.top - offsetTop - GAP - PADDING);
  const below = Math.max(0, offsetTop + viewport.height - anchor.bottom - GAP - PADDING);

  // Return to the preferred side only once it has room to spare.
  let side: Side;
  if (above >= size.height) {
    side = previous === 'bottom' && below >= size.height && above < size.height + FLIP_BUFFER
      ? 'bottom' : 'top';
  } else if (below >= size.height) {
    side = 'bottom';
  } else if (previous && Math.abs(above - below) < FLIP_BUFFER) {
    side = previous;
  } else {
    side = above >= below ? 'top' : 'bottom';
  }

  const maxHeight = side === 'top' ? above : below;
  const maxWidth = Math.max(0, viewport.width - 2 * PADDING);
  const width = Math.min(size.width, maxWidth);
  const left = Math.max(offsetLeft + PADDING, Math.min(
    anchor.right - width, offsetLeft + viewport.width - PADDING - width,
  ));
  const top = side === 'top'
    ? anchor.top - GAP - Math.min(size.height, maxHeight)
    : anchor.bottom + GAP;
  return { side, top, left, maxHeight, maxWidth };
}

export type ResumePopoverPosition = ReturnType<typeof calculateResumePopoverPosition>;

export function useResumeMenu() {
  // Dropdown menu state
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [position, setPosition] = useState<ResumePopoverPosition>({
    top: 0, left: 0, side: 'top', maxWidth: 240, maxHeight: 240,
  });
  const menuBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const menuRef = useRef<HTMLDivElement | null>(null);
  const renamePopoverRef = useRef<HTMLDivElement | null>(null);

  // Rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const handleMenuToggle = useCallback((event: React.MouseEvent, id: string) => {
    event.stopPropagation();
    setRenamingId(null);
    setMenuOpenId(current => current === id ? null : id);
  }, []);

  useLayoutEffect(() => {
    const id = menuOpenId ?? renamingId;
    const popover = menuOpenId ? menuRef.current : renamePopoverRef.current;
    if (!id || !popover) return;

    const visual = window.visualViewport;
    let previous: Side | undefined;
    const update = () => {
      const button = menuBtnRefs.current[id];
      const rect = button?.getBoundingClientRect();
      const viewport = visual ?? {
        width: window.innerWidth, height: window.innerHeight, offsetTop: 0, offsetLeft: 0,
      };
      if (!button?.isConnected || !rect ||
          rect.bottom <= viewport.offsetTop || rect.top >= viewport.offsetTop + viewport.height ||
          rect.right <= viewport.offsetLeft || rect.left >= viewport.offsetLeft + viewport.width) {
        if (menuOpenId) setMenuOpenId(null);
        else setRenamingId(null);
        return;
      }

      // Layout dimensions ignore the entrance scale. Include clipped content and borders.
      const height = popover.scrollHeight + popover.offsetHeight - popover.clientHeight;
      const next = calculateResumePopoverPosition(rect, viewport, {
        width: popover.offsetWidth, height,
      }, previous);
      previous = next.side;
      setPosition(next);
    };

    let frame: number | undefined;
    const scheduleUpdate = () => {
      if (frame !== undefined) return;
      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        update();
      });
    };

    update();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleUpdate) : null;
    observer?.observe(popover);
    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('scroll', scheduleUpdate, true);
    visual?.addEventListener('resize', scheduleUpdate);
    visual?.addEventListener('scroll', scheduleUpdate);
    return () => {
      observer?.disconnect();
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', scheduleUpdate, true);
      visual?.removeEventListener('resize', scheduleUpdate);
      visual?.removeEventListener('scroll', scheduleUpdate);
    };
  }, [menuOpenId, renamingId]);

  // Close menu on click outside
  const handleMenuClose = useCallback(() => {
    setMenuOpenId(null);
  }, []);

  useEffect(() => {
    if (!menuOpenId && !renamingId) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMenuOpenId(null);
      setRenamingId(null);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [menuOpenId, renamingId]);

  useEffect(() => {
    if (!renamingId) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (renamePopoverRef.current?.contains(target)) return;
      setRenamingId(null);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [renamingId]);


  return {
    menuOpenId, setMenuOpenId, menuPos: position, renamePos: position, menuBtnRefs, menuRef, renamePopoverRef,
    renamingId, setRenamingId, renameValue, setRenameValue,
    handleMenuToggle, handleMenuClose,
  };
}

export type ResumeMenuModel = ReturnType<typeof useResumeMenu>;
