import { useCallback, useEffect, useRef, useState, type AnimationEvent } from 'react';

// Keep the card stationary; commit each view change only after its content exits.
export function useAuthContentTransition(open = true) {
  const [phase, setPhase] = useState<'idle' | 'exiting' | 'entering'>('entering');
  const pendingChange = useRef<(() => void) | null>(null);

  const resetTransition = useCallback(() => {
    pendingChange.current = null;
    setPhase('entering');
  }, []);

  useEffect(() => {
    if (!open) resetTransition();
  }, [open, resetTransition]);

  const transition = useCallback((change: () => void) => {
    if (pendingChange.current) return;
    pendingChange.current = change;
    setPhase('exiting');
  }, []);

  const onAnimationEnd = useCallback((event: AnimationEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.animationName === 'pudding-auth-slide-out-left' && pendingChange.current) {
      const change = pendingChange.current;
      pendingChange.current = null;
      change();
      setPhase('entering');
    } else if (event.animationName === 'pudding-auth-slide-in-from-right') {
      setPhase((current) => current === 'entering' ? 'idle' : current);
    }
  }, []);

  const contentRef = useCallback((node: HTMLDivElement | null) => {
    if (node) node.inert = phase === 'exiting';
  }, [phase]);

  return {
    transition,
    resetTransition,
    exiting: phase === 'exiting',
    contentProps: { ref: contentRef, className: `pudding-auth-content is-${phase}`, onAnimationEnd },
  };
}
