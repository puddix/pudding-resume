/**
 * Public API client for the separate template and theme libraries.
 * All endpoints are public (no auth required).
 */
import type { ResumeData, TemplateCategoryEntry, TemplateLibraryEntry, ThemeLibraryEntry } from '../types/resume';
import { api } from '../utils/api';

/** Backend JSON format for theme library entries */
interface ApiThemeLibrary {
  id: string;
  name: string;
  layout_id: string;
  categories: string[];
  preview_image?: string;
  preview_version?: string;
  sort_order: number;
}

interface ApiTemplateLibrary {
  id: string;
  name: string;
  categories: string[];
  content: ResumeData;
  default_theme_id: string;
  default_theme: ApiThemeLibrary;
}

interface ApiTemplateCategory {
  slug: string;
  aliases?: { name: string }[];
  id: string;
  name: string;
  sort_order: number;
}

export interface TemplateLibraryQuery {
  page: number;
  size: number;
  category?: string;
  categorySlug?: string;
}

export interface TemplateLibraryPage {
  templates: TemplateLibraryEntry[];
  total: number;
  page: number;
  size: number;
}

function mapTheme(t: ApiThemeLibrary): ThemeLibraryEntry {
  return {
    id: t.id,
    name: t.name,
    layoutId: t.layout_id,
    categories: t.categories || [],
    previewImage: t.preview_image,
    previewVersion: t.preview_version,
  };
}

/** Get all visual themes used by the resume editor. */
export async function getThemeLibraries(): Promise<ThemeLibraryEntry[]> {
  const res = await api.get<{ themes: ApiThemeLibrary[] }>('/api/themes');
  return (res.themes || []).map(mapTheme);
}

function mapTemplate(template: ApiTemplateLibrary): TemplateLibraryEntry {
  return {
    id: template.id,
    name: template.name,
    categories: template.categories || [],
    content: template.content,
    defaultThemeId: template.default_theme_id,
    defaultTheme: mapTheme(template.default_theme),
  };
}

/** Get one server-paginated page of categorized resume content templates. */
export async function getTemplateLibraries(query: TemplateLibraryQuery): Promise<TemplateLibraryPage> {
  const params = new URLSearchParams({
    page: String(query.page),
    size: String(query.size),
  });
  if (query.category) params.set('category', query.category);
  if (query.categorySlug) params.set('category_slug', query.categorySlug);

  const res = await api.get<{
    templates: ApiTemplateLibrary[];
    total: number;
    page: number;
    size: number;
  }>(`/api/templates?${params.toString()}`);
  return {
    templates: (res.templates || []).map(mapTemplate),
    total: res.total || 0,
    page: res.page || query.page,
    size: res.size || query.size,
  };
}

/** Get one published resume template for its full-screen preview. */
export async function getTemplateLibrary(id: string): Promise<TemplateLibraryEntry> {
  const res = await api.get<{ template: ApiTemplateLibrary }>(`/api/templates/${encodeURIComponent(id)}`);
  return mapTemplate(res.template);
}

/** Get enabled template categories in the order configured by administrators. */
export async function getTemplateCategories(): Promise<TemplateCategoryEntry[]> {
  const res = await api.get<{ categories: ApiTemplateCategory[] }>('/api/template-categories');
  return (res.categories || []).map((category) => ({
    id: category.id,
    slug: category.slug,
    aliases: category.aliases?.map(({ name }) => name),
    name: category.name,
    sortOrder: category.sort_order,
  }));
}
