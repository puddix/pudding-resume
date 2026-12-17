import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
vi.mock('../components/layout/ResumeThemePicker', () => ({ buildResumePreviewTheme: () => ({ typography: {} }) }));
vi.mock('../components/preview/PreviewComponents', () => ({ ResumePreview: () => null }));
vi.mock('../components/preview/ResumeCardPreviewProvider', () => ({
  ResumeCardPreviewProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../components/common/FontPreloader', () => ({ FontPreloader: () => null }));
vi.mock('../components/template/useCreateResumeFromTemplate', () => ({
  useCreateResumeFromTemplate: () => ({ creatingLayoutId: null, createFromTemplate: vi.fn() }),
}));
vi.mock('../components/template/ResumeTemplateLibrary', () => ({
  ALL_TEMPLATE_CATEGORY: '__all__',
  deriveTemplateCategories: (categories: Array<{ name: string }>) => ['__all__', ...categories.map((item) => item.name)],
  useResumeTemplateLibrary: () => mocks.libraryState,
  useResumeTemplate: () => ({ entry: mocks.libraryState.entries[0], loading: false }),
}));

import TemplatesPage from './TemplatesPage';
import TemplatePreviewPage from './TemplatePreviewPage';

function LocationDisplay() {
  const { pathname, search } = useLocation();
  return <span data-testid="location">{pathname}{search}</span>;
}

function routes(path = '/templates') {
  return (
    <MemoryRouter initialEntries={[path]}>
      <LocationDisplay />
      <Routes>
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/templates/page/:page" element={<TemplatesPage />} />
        <Route path="/templates/:templateId/preview" element={<TemplatePreviewPage />} />
      </Routes>
    </MemoryRouter>
  );
}

const entry: TemplateLibraryEntry = {
  id: 'template-1',
  name: '模板一',
  categories: ['校招'],
  content: {} as ResumeData,
  defaultThemeId: 'classic',
  defaultTheme: { id: 'classic', name: '经典', layoutId: 'classic', categories: [] },
};

describe('TemplatesPage pagination loading', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  beforeEach(() => {
    window.scrollTo = vi.fn();
    mocks.libraryState.entries = [entry];
    mocks.libraryState.total = 16;
    mocks.libraryState.categories = [{ id: 'campus', name: '校招', sortOrder: 1 }];
    mocks.libraryState.loading = false;
  });

  it('returns from preview to the same category and page, then resets when switching categories', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    render(routes());
    fireEvent.click(screen.getByRole('button', { name: '校招' }));
    fireEvent.click(screen.getByText('2'));
    const expected = `/templates/page/2?category=${encodeURIComponent('校招')}`;
    expect(screen.getByTestId('location').textContent).toBe(expected);
    fireEvent.click(screen.getByLabelText('templatesPage.previewAria'));
    fireEvent.click(screen.getByLabelText('resume:templatesPage.backToList'));
    expect(screen.getByTestId('location').textContent).toBe(expected);
    expect(screen.getByText('2').getAttribute('aria-current')).toBe('page');
    fireEvent.click(screen.getByRole('button', { name: 'templatesPage.categories.all' }));
    expect(screen.getByTestId('location').textContent).toBe('/templates');
  });

  it('waits for the total before correcting a direct page link', () => {
    mocks.libraryState.loading = true;
    mocks.libraryState.total = 0;
    const view = render(routes('/templates/page/4'));
    expect(screen.getByTestId('location').textContent).toBe('/templates/page/4');
    mocks.libraryState.loading = false;
    mocks.libraryState.total = 16;
    view.rerender(routes('/templates/page/4'));
    expect(screen.getByTestId('location').textContent).toBe('/templates/page/2');
  });

  it('keeps the title and category navigation mounted while another page loads', () => {
    const view = render(routes());
    expect(screen.getByText('templatesPage.title')).toBeTruthy();
    expect(screen.getByRole('button', { name: '校招' })).toBeTruthy();

    mocks.libraryState.loading = true;
    view.rerender(routes());

    expect(screen.getByText('templatesPage.title')).toBeTruthy();
    expect(screen.getByRole('button', { name: '校招' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
