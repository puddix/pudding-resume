import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TemplateLibraryEntry } from '../../types/resume';

const apiMocks = vi.hoisted(() => ({
  getTemplateCategories: vi.fn(),
  getTemplateLibraries: vi.fn(),
  getTemplateLibrary: vi.fn(),
}));

vi.mock('../../api/templates', () => apiMocks);

import {
  ALL_TEMPLATE_CATEGORY,
  deriveTemplateCategories,
  invalidateResumeTemplateLibraryCache,
  useResumeTemplate,
  useResumeTemplateLibrary,
} from './ResumeTemplateLibrary';

const entry = {
  id: 'frontend',
  name: '前端开发工程师简历',
  categories: ['前端开发', '校招'],
} as TemplateLibraryEntry;

describe('ResumeTemplateLibrary', () => {
  afterEach(() => {
    cleanup();
    invalidateResumeTemplateLibraryCache();
    vi.clearAllMocks();
  });

  it('returns database categories in their configured order', () => {
    expect(deriveTemplateCategories([
      { id: 'frontend', slug: 'frontend', name: '前端开发', sortOrder: 1 },
      { id: 'campus', slug: 'campus', name: '校招', sortOrder: 2 },
    ])).toEqual([
      ALL_TEMPLATE_CATEGORY,
      '前端开发',
      '校招',
    ]);
  });

  it('requests only the selected server page and category', async () => {
    apiMocks.getTemplateLibraries.mockResolvedValue({
      templates: [entry],
      total: 17,
      page: 2,
      size: 8,
    });
    apiMocks.getTemplateCategories.mockResolvedValue([]);

    const { result } = renderHook(() => useResumeTemplateLibrary(true, 2, 8, '校招'));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(apiMocks.getTemplateLibraries).toHaveBeenCalledWith({ page: 2, size: 8, category: '校招' });
    expect(result.current.entries).toEqual([entry]);
    expect(result.current.total).toBe(17);
  });

  it('loads a directly opened template through the detail endpoint', async () => {
    apiMocks.getTemplateLibrary.mockResolvedValue(entry);

    const { result } = renderHook(() => useResumeTemplate('frontend'));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(apiMocks.getTemplateLibrary).toHaveBeenCalledWith('frontend');
    expect(result.current.entry).toEqual(entry);
  });
});
