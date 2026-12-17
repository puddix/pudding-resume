import { useEffect, useState } from 'react';
import { getTemplateCategories, getTemplateLibraries, getTemplateLibrary } from '../../api/templates';
import type { TemplateCategoryEntry, TemplateLibraryEntry } from '../../types/resume';

export const ALL_TEMPLATE_CATEGORY = '__all__';

export function deriveTemplateCategories(categories: TemplateCategoryEntry[]): string[] {
  return [ALL_TEMPLATE_CATEGORY, ...categories.map((category) => category.name)];
}

interface TemplatePageData {
  entries: TemplateLibraryEntry[];
  total: number;
  page: number;
  size: number;
}

interface TimedCache<T> {
  data: T;
  cachedAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const pageCache = new Map<string, TimedCache<TemplatePageData>>();
const detailCache = new Map<string, TimedCache<TemplateLibraryEntry>>();
let categoryCache: TimedCache<TemplateCategoryEntry[]> | null = null;
const pendingPages = new Map<string, Promise<TemplatePageData>>();
const pendingDetails = new Map<string, Promise<TemplateLibraryEntry>>();
let pendingCategories: Promise<TemplateCategoryEntry[]> | null = null;

function isFresh(cachedAt: number) {
  return Date.now() - cachedAt <= CACHE_TTL_MS;
}

function pageCacheKey(page: number, size: number, category?: string, slug?: string) {
  return JSON.stringify([page, size, category, slug]);
}

function readPageCache(key: string): TemplatePageData | null {
  const cached = pageCache.get(key);
  if (!cached) return null;
  if (!isFresh(cached.cachedAt)) {
    pageCache.delete(key);
    return null;
  }
  return cached.data;
}

function readCategoryCache(): TemplateCategoryEntry[] | null {
  if (!categoryCache) return null;
  if (!isFresh(categoryCache.cachedAt)) {
    categoryCache = null;
    return null;
  }
  return categoryCache.data;
}

function readKnownTemplate(id: string): TemplateLibraryEntry | null {
  const detail = detailCache.get(id);
  if (detail && isFresh(detail.cachedAt)) return detail.data;
  if (detail) detailCache.delete(id);

  for (const [key, cached] of pageCache) {
    if (!isFresh(cached.cachedAt)) {
      pageCache.delete(key);
      continue;
    }
    const entry = cached.data.entries.find((item) => item.id === id);
    if (entry) return entry;
  }
  return null;
}

export function invalidateResumeTemplateLibraryCache() {
  pageCache.clear();
  detailCache.clear();
  categoryCache = null;
}

function loadTemplatePage(page: number, size: number, category?: string, categorySlug?: string): Promise<TemplatePageData> {
  const key = pageCacheKey(page, size, category, categorySlug);
  const cached = readPageCache(key);
  if (cached) return Promise.resolve(cached);
  const pending = pendingPages.get(key);
  if (pending) return pending;

  const request = getTemplateLibraries({ page, size, category, categorySlug })
    .then((result) => {
      const data = { entries: result.templates, total: result.total, page: result.page, size: result.size };
      pageCache.set(key, { data, cachedAt: Date.now() });
      return data;
    })
    .finally(() => pendingPages.delete(key));
  pendingPages.set(key, request);
  return request;
}

function loadCategories(): Promise<TemplateCategoryEntry[]> {
  const cached = readCategoryCache();
  if (cached) return Promise.resolve(cached);
  if (pendingCategories) return pendingCategories;

  pendingCategories = getTemplateCategories()
    .then((categories) => {
      categoryCache = { data: categories, cachedAt: Date.now() };
      return categories;
    })
    .finally(() => {
      pendingCategories = null;
    });
  return pendingCategories;
}

function loadTemplateDetail(id: string): Promise<TemplateLibraryEntry> {
  const cached = readKnownTemplate(id);
  if (cached) return Promise.resolve(cached);
  const pending = pendingDetails.get(id);
  if (pending) return pending;

  const request = getTemplateLibrary(id)
    .then((entry) => {
      detailCache.set(id, { data: entry, cachedAt: Date.now() });
      return entry;
    })
    .finally(() => pendingDetails.delete(id));
  pendingDetails.set(id, request);
  return request;
}

export function useResumeTemplateLibrary(enabled: boolean, page = 1, size = 8, category?: string, slug?: string) {
  const key = pageCacheKey(page, size, category, slug);
  const initialPage = readPageCache(key);
  const [entries, setEntries] = useState<TemplateLibraryEntry[]>(initialPage?.entries ?? []);
  const [total, setTotal] = useState(initialPage?.total ?? 0);
  const [categories, setCategories] = useState<TemplateCategoryEntry[]>(readCategoryCache() ?? []);
  const [resolvedKey, setResolvedKey] = useState(initialPage && readCategoryCache() ? key : null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const cachedPage = readPageCache(key);
    const cachedCategories = readCategoryCache();
    if (cachedPage) {
      setEntries(cachedPage.entries);
      setTotal(cachedPage.total);
    }
    if (cachedCategories) setCategories(cachedCategories);
    setFailed(false);
    setResolvedKey(cachedPage && cachedCategories ? key : null);

    Promise.all([
      cachedPage ? Promise.resolve(cachedPage) : loadTemplatePage(page, size, category, slug),
      cachedCategories ? Promise.resolve(cachedCategories) : loadCategories(),
    ])
      .then(([loadedPage, loadedCategories]) => {
        if (cancelled) return;
        setEntries(loadedPage.entries);
        setTotal(loadedPage.total);
        setCategories(loadedCategories);
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          setEntries([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (!cancelled) setResolvedKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [category, slug, enabled, key, page, size]);

  useEffect(() => {
    window.addEventListener('pudding:template-library-changed', invalidateResumeTemplateLibraryCache);
    return () => window.removeEventListener('pudding:template-library-changed', invalidateResumeTemplateLibraryCache);
  }, []);

  return { entries, total, categories, loading: enabled && resolvedKey !== key, failed };
}

export function useResumeTemplate(id: string | undefined) {
  const initialEntry = id ? readKnownTemplate(id) : null;
  const [entry, setEntry] = useState<TemplateLibraryEntry | null>(initialEntry);
  const [loading, setLoading] = useState(Boolean(id && !initialEntry));

  useEffect(() => {
    if (!id) {
      setEntry(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const cached = readKnownTemplate(id);
    if (cached) {
      setEntry(cached);
      setLoading(false);
      return;
    }

    setLoading(true);
    loadTemplateDetail(id)
      .then((loaded) => {
        if (!cancelled) setEntry(loaded);
      })
      .catch(() => {
        if (!cancelled) setEntry(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  return { entry, loading };
}
