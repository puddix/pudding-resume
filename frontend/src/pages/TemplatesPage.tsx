import { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Eye, Loader2 } from 'lucide-react';
import { FloatingHeader } from '../components/common/FloatingHeader';
import {
  LazyResumeCardPreview,
} from '../components/preview/ResumeCardPreview';
import { EmptyResumePreview } from '../components/preview/ResumePreviewSkeleton';
import {
  buildResumePreviewTheme,
} from '../components/layout/ResumeThemePicker';
import {
  ALL_TEMPLATE_CATEGORY,
  deriveTemplateCategories,
  useResumeTemplateLibrary,
} from '../components/template/ResumeTemplateLibrary';
import { useCreateResumeFromTemplate } from '../components/template/useCreateResumeFromTemplate';
import { TemplatePagination } from '../components/template/TemplatePagination';
import { legacyCategorySlug, templateListPath } from './templateCategoryNavigation';

const TEMPLATES_PER_PAGE = 8;
let previewOrigin: { key: string; top: number } | undefined;

export default function TemplatesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { pathname, key } = useLocation();
  const { page, slug } = useParams();
  const { t } = useTranslation('resume');
  const { creatingLayoutId, createFromTemplate } = useCreateResumeFromTemplate();
  const requestedPage = Number(page);
  const currentPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const legacyName = searchParams.get('category');
  const { entries, total, categories: categoryEntries, loading, failed } = useResumeTemplateLibrary(
    !creatingLayoutId,
    currentPage,
    TEMPLATES_PER_PAGE,
    !slug && legacyName ? legacyName : undefined,
    slug,
  );

  const categories = useMemo(() => deriveTemplateCategories(categoryEntries), [categoryEntries]);
  const selected = categoryEntries.find((category) => slug ? category.slug === slug : category.name === legacyName);
  const activeCategory = selected?.name ?? ALL_TEMPLATE_CATEGORY;
  const totalPages = Math.ceil(total / TEMPLATES_PER_PAGE);
  const initialLoading = loading && entries.length === 0 && categoryEntries.length === 0;
  useEffect(() => {
    if (loading || failed || creatingLayoutId) return;
    if (!slug && legacyName) {
      if (selected && !selected.slug) return;
      const targetSlug = legacyCategorySlug(categoryEntries, legacyName);
      navigate(templateListPath(targetSlug ? currentPage : 1, targetSlug), { replace: true });
      return;
    }
    if (slug && !selected) {
      navigate('/templates', { replace: true });
      return;
    }
    const target = templateListPath(Math.min(currentPage, Math.max(1, totalPages)), slug);
    if (pathname !== target || legacyName !== null) navigate(target, { replace: true });
  }, [loading, failed, creatingLayoutId, slug, selected, legacyName, categoryEntries, currentPage, totalPages, pathname, navigate]);

  useEffect(() => {
    if (loading || failed || previewOrigin?.key !== key || !scrollContainerRef.current) return;
    scrollContainerRef.current.scrollTop = previewOrigin.top;
    previewOrigin = undefined;
  }, [key, loading, failed]);

  const handleCategoryChange = (category: string) => {
    const item = categoryEntries.find((entry) => entry.name === category);
    navigate(item && !item.slug ? `/templates?category=${encodeURIComponent(category)}` : templateListPath(1, item?.slug), { replace: true });
  };

  const handlePageChange = (page: number) => {
    navigate({ pathname: templateListPath(page, slug), search: !slug && legacyName ? `?category=${encodeURIComponent(legacyName)}` : '' }, { replace: true });
  };

  return (
    <div className="app-layout bg-[var(--bg-page)] text-gray-900 theme-color-transition">
      <FloatingHeader />

      <main ref={scrollContainerRef} className="flex flex-col pt-5 sm:pt-9">
        {creatingLayoutId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-gray-400">
              <Loader2 className="h-8 w-8 animate-spin text-[#3B82F6]" />
              <span className="text-sm">{t('templatesPage.enteringEditor')}</span>
            </div>
          </div>
        ) : initialLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-gray-400">
              <div className="w-8 h-8 border-2 border-gray-200 border-t-[#1e2836] rounded-full animate-spin" />
              <p className="text-sm">{t('templatesPage.loading')}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col flex-auto">
            <div className="flex-shrink-0">
              <div className="page-content pb-4">
                <div className="mb-7 min-w-0 sm:mb-8">
                  <div className="flex items-center gap-2.5">
                    <h1 className="text-[28px] font-semibold tracking-tight text-[#111827] dark:text-slate-50 sm:text-[32px]">
                      {t('templatesPage.title')}
                    </h1>
                    <span className="inline-flex h-6 flex-shrink-0 items-center rounded-full bg-[var(--theme-accent)] px-[9px] text-xs font-semibold text-[var(--theme-accent-foreground)]">
                      {t('templatesPage.count', { count: total })}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-2 pb-1">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      aria-pressed={activeCategory === cat}
                      type="button"
                      onClick={() => handleCategoryChange(cat)}
                      className={`inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-4 text-[15px] font-bold tracking-normal transition-colors ${activeCategory === cat
                          ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-foreground)]'
                          : 'text-gray-800 hover:!bg-[var(--theme-accent)] hover:!text-[var(--theme-accent-foreground)] dark:text-[color:var(--text-secondary)]'
                        }`}
                    >
                      {cat === ALL_TEMPLATE_CATEGORY
                        ? t('templatesPage.categories.all')
                        : t(`templatesPage.categories.${cat}`, { defaultValue: cat })}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div
                className="page-content relative py-6"
                data-global-toolbar-content
                aria-busy={loading}
              >
                <div className={`transition-opacity duration-200 ${loading ? 'pointer-events-none opacity-50' : 'opacity-100'}`}>
                {entries.length === 0 ? (
                  <div className="flex min-h-[360px] flex-col items-center justify-center text-gray-400">
                    <p className="text-sm">{t('templatesPage.empty')}</p>
                  </div>
                ) : (
                  <div className="resume-library-grid">
                    {entries.map((entry) => {
                      const previewTheme = buildResumePreviewTheme(entry.defaultTheme);

                      return (
                        <div key={entry.id} className="relative group w-full">
                          <div className="resume-grid-card theme-color-transition w-full rounded-[22px] border border-slate-200/60 overflow-hidden relative">
                            <div className="pointer-events-none invisible" aria-hidden="true">
                              <div className="aspect-[4/5] w-full" />
                              <div className="resume-grid-card-footer-spacer" />
                            </div>

                            <div className="resume-grid-card-preview absolute inset-0 z-0 h-full w-full block bg-white overflow-hidden">
                              <div className="resume-grid-card-preview-surface absolute inset-0 bg-gray-100">
                                {entry.content ? (
                                  <LazyResumeCardPreview
                                    content={entry.content}
                                    theme={previewTheme}
                                    scrollRootRef={scrollContainerRef}
                                  />
                                ) : (
                                  <EmptyResumePreview />
                                )}
                              </div>
                            </div>

                            <div
                              className="resume-grid-card-footer absolute inset-x-0 bottom-0 z-10 overflow-hidden border-t border-slate-100/80"
                              onMouseDown={(event) => event.stopPropagation()}
                            >
                              <div className="pointer-events-none absolute inset-0 flex min-w-0 -translate-y-1 items-center justify-between gap-2 px-4 opacity-0 transition-all duration-200 sm:pointer-events-auto sm:translate-y-0 sm:px-3.5 sm:opacity-100 sm:group-hover:pointer-events-none sm:group-hover:-translate-y-1 sm:group-hover:opacity-0 sm:group-focus-within:pointer-events-none sm:group-focus-within:-translate-y-1 sm:group-focus-within:opacity-0">
                                <h3 className="resume-card-title min-w-0 font-semibold text-slate-900 truncate text-sm">
                                  {entry.name}
                                </h3>
                                <span className="flex-shrink-0 inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100/70 text-slate-500 text-[10px] font-medium border border-slate-200/70">
                                  {entry.categories[0] || t('templatesPage.categories.all')}
                                </span>
                              </div>
                              <div className="pointer-events-auto absolute inset-0 flex translate-y-0 items-center gap-2 p-2 opacity-100 transition-all duration-200 sm:pointer-events-none sm:translate-y-1 sm:py-1 sm:opacity-0 sm:group-hover:pointer-events-auto sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:group-focus-within:pointer-events-auto sm:group-focus-within:translate-y-0 sm:group-focus-within:opacity-100">
                                <button
                                  type="button"
                                  onClick={() => {
                                    previewOrigin = { key, top: scrollContainerRef.current?.scrollTop ?? 0 };
                                    navigate(`/templates/${encodeURIComponent(entry.id)}/preview`, {
                                      state: { fromTemplateList: true },
                                    });
                                  }}
                                  className="inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:!border-[var(--theme-accent)] hover:!bg-[var(--theme-accent-soft)] hover:!text-[var(--theme-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                                  aria-label={t('templatesPage.previewAria', { name: entry.name })}
                                >
                                  <Eye className="h-4 w-4" />
                                  {t('templatesPage.preview')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void createFromTemplate(entry)}
                                  className="inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--theme-accent)] px-3 text-sm font-semibold text-[var(--theme-accent-foreground)] shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                                  aria-label={t('templatesPage.useAria', { name: entry.name })}
                                >
                                  {t('templatesPage.use')}
                                  <ArrowRight className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {totalPages > 1 && (
                  <div className="mt-7 pb-4 sm:mt-8">
                    <TemplatePagination
                      currentPage={currentPage}
                      totalPages={totalPages}
                      onPageChange={handlePageChange}
                      previousLabel={t('templatesPage.pagination.previous')}
                      nextLabel={t('templatesPage.pagination.next')}
                      jumpLabel={t('templatesPage.pagination.label')}
                      pageLabel={(page) => t('templatesPage.pagination.pageAria', { page })}
                    />
                  </div>
                )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
