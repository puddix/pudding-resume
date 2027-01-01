import { useEffect, useRef, type RefObject } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDiagnosisContext } from '../../../context/DiagnosisContext';
import type { DiagnosisItem } from '../../../types/resume';

interface MobileDiagnosisCardProps {
  item: DiagnosisItem;
  issueLabel: string;
  containerRef: RefObject<HTMLElement | null>;
}

export function MobileDiagnosisCard({ item, issueLabel, containerRef }: MobileDiagnosisCardProps) {
  const { t } = useTranslation('editor');
  const { items, setActiveItem, ignoreItem, optimizeItem } = useDiagnosisContext();
  const card = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; atTop: boolean } | null>(null);
  const index = items.findIndex(entry => entry.id === item.id);
  const previous = items[index - 1]?.id;
  const next = items[index + 1]?.id;

  useEffect(() => {
    const outside = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || card.current?.contains(event.target)) return;
      if (!event.target.closest('[data-diagnosis-id], [data-diagnosis-trigger]')) setActiveItem(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActiveItem(null);
    };
    document.addEventListener('click', outside, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('click', outside, true);
      document.removeEventListener('keydown', escape);
    };
  }, [setActiveItem]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (body.current) body.current.scrollTop = 0;
    // A page can contain clipped copies of the same text after pagination.
    const reveal = () => {
      if (!card.current) return;
      for (const mark of container.querySelectorAll<HTMLElement>('[data-diagnosis-id]')) {
        if (mark.dataset.diagnosisId !== item.id) continue;
        const paper = mark.closest('.resume-paper')?.getBoundingClientRect();
        const line = Array.from(mark.getClientRects()).find(rect =>
          rect.height && (!paper || (rect.bottom > paper.top && rect.top < paper.bottom)));
        if (!line) continue;
        const bounds = container.getBoundingClientRect();
        const top = Math.max(bounds.top, 64);
        const bottom = card.current.getBoundingClientRect().top - 12;
        const dy = line.top + line.height / 2 - (top + bottom) / 2;
        const dx = line.left < bounds.left + 12 || line.right > bounds.right - 12
          ? line.left - bounds.left - 12 : 0;
        container.scrollBy({
          top: dy, left: dx,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
        return;
      }
    };
    const timer = window.setTimeout(reveal, 160);
    window.addEventListener('resize', reveal);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', reveal);
    };
  }, [containerRef, item.id]);

  return (
    <div
      ref={card}
      className="no-print app-nav-glass mobile-diagnosis-card"
      role="region"
      aria-label={t('diagnosisPanel.popover.title')}
      data-diagnosis-popover="true"
      data-export-exclude="diagnosis-bottom-card"
      onPointerDown={event => event.stopPropagation()}
      onClick={event => event.stopPropagation()}
      onTouchStart={event => {
        const touch = event.touches[0];
        start.current = event.touches.length === 1
          ? { x: touch.clientX, y: touch.clientY, atTop: !body.current?.scrollTop } : null;
      }}
      onTouchCancel={() => { start.current = null; }}
      onTouchEnd={event => {
        const origin = start.current;
        start.current = null;
        if (!origin) return;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - origin.x;
        const dy = touch.clientY - origin.y;
        if (dy > 50 && dy > Math.abs(dx) && origin.atTop) setActiveItem(null);
        else if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
          const target = dx < 0 ? next : previous;
          if (target) setActiveItem(target);
        }
      }}
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Sparkles className="h-4 w-4 text-blue-500" />
        {t('diagnosisPanel.popover.title')}
        <span className="text-xs font-medium tabular-nums text-[var(--text-secondary)]">{index + 1} / {items.length}</span>
        <span className="ai-bubble-badge ml-auto">{issueLabel}</span>
      </div>
      <div ref={body} aria-live="polite" className="min-h-0 overflow-y-auto overscroll-contain break-words text-[13px] leading-relaxed">
        <p className="text-[var(--text-secondary)]">{item.suggestion}</p>
        {item.replacement && <p className="mt-2 rounded-2xl bg-[var(--bg-hover)] px-3 py-2">{item.replacement}</p>}
      </div>
      <div className="flex items-center">
        <button type="button" className="grid size-10 place-items-center disabled:opacity-30"
          aria-label={t('diagnosisPanel.popover.previous')} disabled={!previous} onClick={() => setActiveItem(previous)}>
          <ChevronLeft size={19} />
        </button>
        <button type="button" className="grid size-10 place-items-center disabled:opacity-30"
          aria-label={t('diagnosisPanel.popover.next')} disabled={!next} onClick={() => setActiveItem(next)}>
          <ChevronRight size={19} />
        </button>
        <button type="button" className="ai-bubble-btn-ignore ml-auto" onClick={() => ignoreItem(item.id, next ?? previous)}>
          {t('diagnosisPanel.popover.ignore')}
        </button>
        <button type="button" className="ai-bubble-btn-apply" disabled={!item.replacement}
          onClick={() => optimizeItem(item.id, next ?? previous)}>
          {t('diagnosisPanel.popover.replace')}
        </button>
      </div>
    </div>
  );
}
