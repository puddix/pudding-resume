import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResumeData, TemplateLibraryEntry } from '../types/resume';

const mocks = vi.hoisted(() => ({
  libraryState: {
    entries: [] as TemplateLibraryEntry[],
    total: 0,
    categories: [] as Array<{ id: string; name: string; sortOrder: number }>,
    loading: false,
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));
vi.mock('../components/auth/NavbarAuth', () => ({ NavbarAuth: () => null }));
vi.mock('../components/common/LogoIcon', () => ({ default: () => null }));
vi.mock('../components/common/TopNavLinks', () => ({ TopNavLinks: () => null }));
vi.mock('../components/preview/ResumeCardPreview', () => ({ LazyResumeCardPreview: () => null }));
vi.mock('../components/preview/ResumePreviewSkeleton', () => ({ EmptyResumePreview: () => null }));
vi.mock('../components/layout/ResumeThemePicker', () => ({ buildResumePreviewTheme: () => ({}) }));
vi.mock('../components/template/useCreateResumeFromTemplate', () => ({
  useCreateResumeFromTemplate: () => ({ creatingLayoutId: null, createFromTemplate: vi.fn() }),
}));
vi.mock('../components/template/TemplatePagination', () => ({ TemplatePagination: () => null }));
vi.mock('../components/template/ResumeTemplateLibrary', () => ({
  ALL_TEMPLATE_CATEGORY: '__all__',
  deriveTemplateCategories: (categories: Array<{ name: string }>) => ['__all__', ...categories.map((item) => item.name)],
  useResumeTemplateLibrary: () => mocks.libraryState,
}));

import TemplatesPage from './TemplatesPage';

const entry: TemplateLibraryEntry = {
  id: 'template-1',
  name: '模板一',
  categories: ['校招'],
  content: {} as ResumeData,
  defaultThemeId: 'classic',
  defaultTheme: { id: 'classic', name: '经典', layoutId: 'classic', categories: [] },
};

describe('TemplatesPage pagination loading', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    mocks.libraryState.entries = [entry];
    mocks.libraryState.total = 16;
    mocks.libraryState.categories = [{ id: 'campus', name: '校招', sortOrder: 1 }];
    mocks.libraryState.loading = false;
  });

  it('keeps the title and category navigation mounted while another page loads', () => {
    const view = render(<MemoryRouter><TemplatesPage /></MemoryRouter>);
    expect(screen.getByText('templatesPage.title')).toBeTruthy();
    expect(screen.getByRole('button', { name: '校招' })).toBeTruthy();

    mocks.libraryState.loading = true;
    view.rerender(<MemoryRouter><TemplatesPage /></MemoryRouter>);

    expect(screen.getByText('templatesPage.title')).toBeTruthy();
    expect(screen.getByRole('button', { name: '校招' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
