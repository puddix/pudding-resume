import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { getThemeLibraries } from '../../api/templates';
import { ResumeCardPreview } from '../preview/ResumeCardPreview';
import type { ResumeData, ThemeLibraryEntry, ThemeSettings } from '../../types/resume';
import { createInitialThemeSettings } from '../../utils/resumeDraft';
import { getLayoutDefaultColor, resolveLayout } from '../../registry/layouts';

export const ALL_THEME_CATEGORY = '__all__';

const THEME_CATEGORY_ORDER = ['简约', '商务', '现代', '单栏', '双栏', '创意', '清新', '经典', '图标'];

export function deriveThemeCategories(entries: ThemeLibraryEntry[]): string[] {
  const available = new Set(entries.flatMap((entry) => entry.categories));
  entries.forEach((entry) => {
    available.add(resolveLayout(entry.layoutId).signature.layout === 'double-column' ? '双栏' : '单栏');
  });
  const ordered = THEME_CATEGORY_ORDER.filter((category) => available.delete(category));
  return [ALL_THEME_CATEGORY, ...ordered, ...Array.from(available).sort()];
}

export function filterResumeThemeEntries(
  entries: ThemeLibraryEntry[],
  activeCategory: string,
): ThemeLibraryEntry[] {
  if (activeCategory === ALL_THEME_CATEGORY) return entries;
  if (activeCategory === '单栏' || activeCategory === '双栏') {
    const expected = activeCategory === '双栏' ? 'double-column' : 'single-column';
    return entries.filter((entry) => resolveLayout(entry.layoutId).signature.layout === expected);
  }
  return entries.filter((entry) => entry.categories.includes(activeCategory));
}

export function buildResumePreviewTheme(entry: ThemeLibraryEntry): ThemeSettings {
  const theme = createInitialThemeSettings(entry.layoutId, getLayoutDefaultColor(entry.layoutId));

  return {
    ...theme,
    watermark: {
      ...theme.watermark,
      enabled: false,
    },
  };
}

interface ResumeThemeLibraryData {
  entries: ThemeLibraryEntry[];
}

interface ResumeThemeLibraryCache extends ResumeThemeLibraryData {
  cachedAt: number;
}

const RESUME_THEME_LIBRARY_CACHE_TTL_MS = 5 * 60 * 1000;

let resumeThemeLibraryCache: ResumeThemeLibraryCache | null = null;
let resumeThemeLibraryRequest: Promise<ResumeThemeLibraryData> | null = null;

function readResumeThemeLibraryCache(): ResumeThemeLibraryData | null {
  if (!resumeThemeLibraryCache) return null;

  if (Date.now() - resumeThemeLibraryCache.cachedAt > RESUME_THEME_LIBRARY_CACHE_TTL_MS) {
    return null;
  }

  return {
    entries: resumeThemeLibraryCache.entries,
  };
}

function loadResumeThemeLibrary(): Promise<ResumeThemeLibraryData> {
  const cached = readResumeThemeLibraryCache();
  if (cached) return Promise.resolve(cached);

  if (!resumeThemeLibraryRequest) {
    resumeThemeLibraryRequest = getThemeLibraries()
      .then((entries) => {
        const library = { entries };
        resumeThemeLibraryCache = { ...library, cachedAt: Date.now() };
        return library;
      })
      .catch(() => ({ entries: [] }))
      .finally(() => {
        resumeThemeLibraryRequest = null;
      });
  }

  return resumeThemeLibraryRequest;
}

export function useResumeThemeLibrary(enabled: boolean) {
  const cached = readResumeThemeLibraryCache();
  const [entries, setEntries] = useState<ThemeLibraryEntry[]>(() => cached?.entries ?? []);
  const [loading, setLoading] = useState(() => enabled && !cached);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    const cachedLibrary = readResumeThemeLibraryCache();
    if (cachedLibrary) {
      setEntries(cachedLibrary.entries);
      setLoading(false);
      return;
    }

    setLoading(true);
    loadResumeThemeLibrary()
      .then((library) => {
        if (cancelled) return;
        setEntries(library.entries);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { entries, loading };
}

interface ResumeThemeCardsProps {
  entries: ThemeLibraryEntry[];
  /** Resume content rendered in every theme preview. */
  content: ResumeData;
  loading: boolean;
  selectedLayoutId: string | null;
  onSelect: (layoutId: string) => void;
  currentLayoutId?: string;
  showCurrentBadge?: boolean;
  gridClassName?: string;
  loadingClassName?: string;
  loadingText?: string;
  emptyText?: string;
  compact?: boolean;
  /** Override the base card className (unselected state). Default matches the resume grid card surface. */
  cardClassName?: string;
  /** Layout ID that is currently being applied – shows loading state */
  applyingLayoutId?: string | null;
}

export function ResumeThemeCards({
  entries,
  content,
  loading,
  selectedLayoutId,
  onSelect,
  currentLayoutId,
  showCurrentBadge = false,
  gridClassName = 'grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4',
  loadingClassName = 'min-h-[300px]',
  loadingText,
  emptyText,
  compact = false,
  cardClassName,
  applyingLayoutId,
}: ResumeThemeCardsProps) {
  const { t } = useTranslation('editor');
  const resolvedLoadingText = loadingText ?? t('themePicker.loading');
  const resolvedEmptyText = emptyText ?? t('themePicker.empty');

  if (loading) {
    return (
      <div className={`flex items-center justify-center text-gray-400 ${loadingClassName}`}>
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-[var(--theme-accent)]" />
          <p className="text-sm">{resolvedLoadingText}</p>
        </div>
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center text-gray-400 ${loadingClassName}`}>
        <p className="text-sm">{resolvedEmptyText}</p>
      </div>
    );
  }

  return (
    <div className={gridClassName}>
      {entries.map((entry) => {
        const isSelected = selectedLayoutId === entry.layoutId;
        const isCurrent = showCurrentBadge && currentLayoutId === entry.layoutId;
        const isApplying = applyingLayoutId === entry.layoutId;
        const previewTheme = buildResumePreviewTheme(entry);
        const previewVersion = entry.previewVersion ?? resolveLayout(entry.layoutId).previewVersion;

        return (
          <button
            key={`${entry.id}-${previewVersion}`}
            type="button"
            aria-label={t('themePicker.selectAria', { name: entry.name })}
            onClick={() => onSelect(entry.layoutId)}
            disabled={!!applyingLayoutId}
            className={`theme-color-transition resume-grid-card resume-theme-card relative flex cursor-pointer flex-col overflow-hidden text-left ${
              cardClassName ?? 'rounded-[22px] border border-slate-200/60 bg-white'
            } ${
              isSelected
                ? 'resume-theme-card-selected border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] shadow-md'
                : ''
            } ${
              isApplying ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]' : ''
            } ${
              applyingLayoutId ? 'pointer-events-none' : ''
            }`}
          >
            <div className="resume-theme-preview relative aspect-[4/5] overflow-hidden bg-gray-100">
              <ResumeCardPreview
                key={`${entry.layoutId}-${previewVersion}`}
                content={content}
                theme={previewTheme}
              />

              {/* Loading overlay when applying */}
              {isApplying && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="h-6 w-6 animate-spin text-[var(--theme-accent)]" />
                    <span className="text-xs font-medium text-[var(--theme-accent)]">{t('themePicker.applying')}</span>
                  </div>
                </div>
              )}
            </div>

            <div className={`theme-color-transition resume-theme-card-footer border-t border-gray-50 ${compact ? 'p-2.5' : 'p-3'} ${isSelected ? 'bg-[var(--bg-hover)]' : 'bg-white'}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className={`resume-card-title theme-color-transition truncate text-sm font-bold leading-snug ${isSelected ? 'text-[var(--theme-accent)]' : 'text-gray-900'}`}>
                    {entry.name}
                  </h4>
                </div>
                {isCurrent && (
                  <span className="theme-color-transition resume-theme-current-badge inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[10px] font-medium text-green-600">
                    <CheckCircle2 className="h-3 w-3" />
                    {t('themePicker.current')}
                  </span>
                )}
              </div>
            </div>

            {isSelected && !isCurrent && (
              <div className="absolute left-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--theme-accent)] shadow-sm">
                <svg
                  className="h-3 w-3 text-[var(--theme-accent-foreground)]"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={3}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
