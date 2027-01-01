import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ResumeData, ThemeLibraryEntry } from '../../types/resume';
import { LazyResumeCardPreview, ResumeCardPreview } from '../preview/ResumeCardPreview';
import { ALL_THEME_CATEGORY, buildResumePreviewTheme } from './ResumeThemePicker';
import { lockModalScroll } from '../../utils/modalScrollLock';

interface Props {
  categories: string[];
  category: string;
  onCategory: (category: string) => void;
  entries: ThemeLibraryEntry[];
  content: ResumeData;
  loading: boolean;
  currentLayoutId: string;
  applying: boolean;
  onApply: (layoutId: string) => void;
  onClose: () => void;
}

export function MobileThemeBrowser({
  categories, category, onCategory, entries, content, loading, currentLayoutId, applying, onApply, onClose,
}: Props) {
  const { t } = useTranslation(['editor', 'common']);
  const [index, setIndex] = useState<number | null>(null);
  const preview = index === null ? undefined : entries[index];
  const themes = useMemo(() => entries.map(buildResumePreviewTheme), [entries]);
  const filters = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const touch = useRef<{ x: number; y: number; atTop: boolean } | null>(null);

  function closePreview() {
    if (!applying) setIndex(null);
  }

  useEffect(() => lockModalScroll(), []);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (applying) return;
      if (event.key === 'Escape') {
        if (index === null) onClose();
        else setIndex(null);
      }
      if (index === null) return;
      if (event.key === 'ArrowLeft' && index > 0) setIndex(index - 1);
      if (event.key === 'ArrowRight' && index < entries.length - 1) setIndex(index + 1);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [applying, entries.length, index, onClose]);

  useLayoutEffect(() => {
    if (preview) back.current?.focus({ preventScroll: true });
    else trigger.current?.focus({ preventScroll: true });
  }, [preview]);

  useLayoutEffect(() => {
    const rail = filters.current;
    const active = rail?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!rail || !active) return;
    const position = () => {
      rail.style.setProperty('--lens-width', active.offsetWidth + 'px');
      rail.style.setProperty('--lens-left', active.offsetLeft + 'px');
      rail.scrollTo?.({
        left: active.offsetLeft - (rail.clientWidth - active.offsetWidth) / 2,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(rail);
    observer.observe(active);
    return () => observer.disconnect();
  }, [category, categories]);

  return (
    <>
      <header className="theme-mobile-header">
        <button ref={back} type="button" aria-label={t('common:back')} disabled={applying}
          className="app-nav-glass grid size-10 place-items-center justify-self-start"
          onClick={preview ? closePreview : onClose}>
          <ArrowLeft size={20} />
        </button>
        <h2 className="truncate text-center text-base font-bold">{t('document.resumeTheme.title')}</h2>
        <span className="text-right text-xs tabular-nums text-[var(--text-secondary)]">
          {preview && index !== null ? `${index + 1} / ${entries.length}` : t('themePicker.count', { count: entries.length })}
        </span>
      </header>

      <div className={preview ? 'invisible flex min-h-0 flex-1 flex-col' : 'flex min-h-0 flex-1 flex-col'}>
        <div ref={filters} className="theme-mobile-filters app-nav-glass hide-scrollbar">
          <span className="mobile-dock-lens" aria-hidden="true" />
          {categories.map(name => (
            <button key={name} type="button" aria-pressed={category === name}
              onClick={() => {
                onCategory(name);
                if (grid.current) grid.current.scrollTop = 0;
              }}>
              {name === ALL_THEME_CATEGORY ? t('themePicker.all') : name}
            </button>
          ))}
        </div>
        <div ref={grid} className="theme-mobile-grid hide-scrollbar">
          {(loading || !entries.length) && (
            <p className="col-span-2 flex items-center justify-center gap-2 py-16 text-sm text-[var(--text-secondary)]">
              {loading && <Loader2 className="animate-spin" size={16} />}
              {t(loading ? 'themePicker.loading' : 'themePicker.emptyCategory')}
            </p>
          )}
          {entries.map((entry, i) => (
            <button type="button" key={entry.id} className="min-w-0 text-left"
              aria-current={entry.layoutId === currentLayoutId || undefined}
              aria-label={t('themePicker.previewAria', { name: entry.name })}
              onClick={event => { trigger.current = event.currentTarget; setIndex(i); }}>
              <div className="theme-mobile-paper">
                <LazyResumeCardPreview content={content} theme={themes[i]} scrollRootRef={grid} />
              </div>
              <div className="mt-2 flex items-center gap-1.5 px-1 text-[13px] font-semibold">
                <span className="truncate">{entry.name}</span>
                {entry.layoutId === currentLayoutId && (
                  <span className="ml-auto grid size-4 shrink-0 place-items-center rounded-full bg-[var(--theme-accent)] text-[var(--theme-accent-foreground)]">
                    <Check size={11} strokeWidth={3} />
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {preview && index !== null && (
        <div className="theme-mobile-preview">
          <div key={preview.id} className="theme-mobile-pages hide-scrollbar"
            onTouchStart={event => {
              const point = event.touches[0];
              touch.current = event.touches.length === 1
                ? { x: point.clientX, y: point.clientY, atTop: event.currentTarget.scrollTop <= 0 } : null;
            }}
            onTouchCancel={() => { touch.current = null; }}
            onTouchEnd={event => {
              const start = touch.current;
              touch.current = null;
              if (!start || applying) return;
              const dx = event.changedTouches[0].clientX - start.x;
              const dy = event.changedTouches[0].clientY - start.y;
              if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) {
                const target = index + (dx < 0 ? 1 : -1);
                if (entries[target]) setIndex(target);
              } else if (start.atTop && dy > 64 && dy > Math.abs(dx)) closePreview();
            }}>
            <div className="theme-mobile-paper">
              <ResumeCardPreview content={content} theme={themes[index]} paginated />
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 py-2">
            <button type="button" aria-label={t('themePicker.previous')} disabled={applying || index === 0}
              className="app-nav-glass grid size-10 shrink-0 place-items-center disabled:opacity-30" onClick={() => setIndex(index - 1)}>
              <ChevronLeft size={20} />
            </button>
            <h3 aria-live="polite" className="truncate font-semibold">{preview.name}</h3>
            <button type="button" aria-label={t('themePicker.next')} disabled={applying || index === entries.length - 1}
              className="app-nav-glass grid size-10 shrink-0 place-items-center disabled:opacity-30" onClick={() => setIndex(index + 1)}>
              <ChevronRight size={20} />
            </button>
          </div>
          <button type="button" disabled={applying || preview.layoutId === currentLayoutId}
            className="h-12 shrink-0 rounded-full bg-[var(--theme-accent)] text-sm font-semibold text-[var(--theme-accent-foreground)] disabled:opacity-60"
            onClick={() => onApply(preview.layoutId)}>
            {t(applying ? 'themePicker.applying' : preview.layoutId === currentLayoutId ? 'themePicker.currentTheme' : 'themePicker.useTheme')}
          </button>
        </div>
      )}
    </>
  );
}
