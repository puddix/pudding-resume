import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResumeData } from '../types/resume';
import type { DisplayResume } from './my-resume/useResumeLibrary';

const mocks = vi.hoisted(() => ({
  loggedIn: true,
  localStorageEnabled: false,
  libraryRendered: vi.fn(),
  libraryState: {
    resumes: [] as DisplayResume[],
    loading: false,
    totalResumeCount: 0,
    error: null as string | null,
    refreshList: vi.fn(),
    removeResumeFromList: vi.fn(),
    addResumeToList: vi.fn(),
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ isLoggedIn: mocks.loggedIn, sessionLoading: false }),
  isLocalStorageEnabled: () => mocks.localStorageEnabled,
}));
vi.mock('../components/auth/NavbarAuth', () => ({ NavbarAuth: () => null }));
vi.mock('../components/common/LogoIcon', () => ({ default: () => null }));
vi.mock('../components/common/TopNavLinks', () => ({ TopNavLinks: () => null }));
vi.mock('../components/import/ImportButton', () => ({ ImportButton: () => null }));
vi.mock('../components/resume/CreateResumeModal', () => ({ CreateResumeModal: () => null }));
vi.mock('./my-resume/useResumeLibrary', () => ({
  useResumeLibrary: () => {
    mocks.libraryRendered();
    return mocks.libraryState;
  },
}));
vi.mock('./my-resume/ResumeCard', () => ({
  ResumeCard: ({ resume }: { resume: DisplayResume }) => <Link to={`/resume/${resume.id}`}>{resume.name}</Link>,
}));
vi.mock('./my-resume/useResumeMenu', () => ({
  useResumeMenu: () => ({
    menuOpenId: null,
    menuPos: null,
    renamePos: null,
    menuBtnRefs: { current: {} },
    menuRef: { current: null },
    renamePopoverRef: { current: null },
    renamingId: null,
    renameValue: '',
    setRenameValue: vi.fn(),
    handleMenuToggle: vi.fn(),
    handleMenuClose: vi.fn(),
  }),
}));
vi.mock('./my-resume/useResumeActions', () => ({
  useResumeActions: () => ({
    showCreateModal: false,
    setShowCreateModal: vi.fn(),
    handleCardPreviewClick: vi.fn(),
    handleDeleteClick: vi.fn(),
    handleCopy: vi.fn(),
    handleUploadToCloud: vi.fn(),
    handleRenameStart: vi.fn(),
    handleRenameCancel: vi.fn(),
    handleRenameSubmit: vi.fn(),
    handleNewResume: vi.fn(),
  }),
}));
vi.mock('./my-resume/ResumeActionsMenu', () => ({ ResumeActionsMenu: () => null }));
vi.mock('./my-resume/ResumeRenamePopover', () => ({ ResumeRenamePopover: () => null }));

import { ResumeListRoute } from './ResumeListRoute';

const resume: DisplayResume = {
  id: 'resume-1',
  name: '我的简历一',
  content: {} as ResumeData,
  updated_at: '2026-08-26T00:00:00.000Z',
  source: 'cloud',
  _hasCloud: true,
  _hasLocal: false,
};

function Editor() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>Back</button>;
}

function LocationDisplay() {
  const { pathname, search } = useLocation();
  return <output>{pathname}{search}</output>;
}

function routes(initialPath = '/resumes') {
  return (
    <MemoryRouter initialEntries={[initialPath]}>
      <LocationDisplay />
      <Routes>
        <Route path="/resumes" element={<ResumeListRoute />} />
        <Route path="/resumes/page/:page" element={<ResumeListRoute />} />
        <Route path="/resume/:id" element={<Editor />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('MyResumePage pagination loading', () => {
  afterEach(cleanup);
  beforeEach(() => {
    mocks.loggedIn = true;
    mocks.localStorageEnabled = false;
    mocks.libraryRendered.mockClear();
    mocks.libraryState.resumes = [resume];
    mocks.libraryState.loading = false;
    mocks.libraryState.totalResumeCount = 16;
    mocks.libraryState.error = null;
  });

  it('keeps the same spinner when the page module loads before the list', async () => {
    mocks.libraryState.loading = true;
    mocks.libraryState.resumes = [];
    mocks.libraryState.totalResumeCount = 0;
    render(routes());
    const spinner = () => within(screen.getByRole('main')).getByRole('status').firstElementChild;
    const initial = spinner();
    expect(initial).toBeTruthy();
    await waitFor(() => expect(mocks.libraryRendered).toHaveBeenCalled());
    expect(spinner()).toBe(initial);
  });

  it('restores page two when navigating back from a resume while the list reloads', async () => {
    const view = render(routes());
    fireEvent.click(await screen.findByText('2'));
    expect(screen.getByText('/resumes/page/2')).toBeTruthy();
    fireEvent.click(screen.getByText(resume.name));

    mocks.libraryState.loading = true;
    mocks.libraryState.resumes = [];
    mocks.libraryState.totalResumeCount = 0;
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('/resumes/page/2')).toBeTruthy();
    expect(within(screen.getByRole('main')).getByRole('status').textContent).toBe('list.loadingResumes');

    mocks.libraryState.loading = false;
    mocks.libraryState.resumes = [resume];
    mocks.libraryState.totalResumeCount = 16;
    view.rerender(routes());
    expect(screen.queryByText('list.loadingResumes')).toBeNull();
    expect(screen.getByText('2').getAttribute('aria-current')).toBe('page');
  });

  it.each(['/resumes?page=4', '/resumes/page/4'])('opens page four from %s and keeps page one short', async (path) => {
    mocks.libraryState.totalResumeCount = 32;
    render(routes(path));
    expect(await screen.findByText('/resumes/page/4')).toBeTruthy();
    expect((await screen.findByText('4')).getAttribute('aria-current')).toBe('page');
    fireEvent.click(screen.getByText('1'));
    expect(screen.getByText('/resumes')).toBeTruthy();
  });

  it('falls back to the last available page when the original page disappears', async () => {
    render(routes('/resumes/page/3'));
    expect(await screen.findByText('/resumes/page/2')).toBeTruthy();
    expect(screen.getByText('2').getAttribute('aria-current')).toBe('page');
  });

  it('shows storage setup or status in the guest subtitle and restores the signed-in description', async () => {
    mocks.loggedIn = false;
    const view = render(routes());
    const setup = await screen.findByRole('link', { name: 'list.goConfig' });
    expect(setup.getAttribute('href')).toBe('/settings#storage');
    expect(setup.closest('p')?.textContent).toContain('list.localStorageHint');
    expect(screen.queryByText('list.pageDescription')).toBeNull();

    mocks.localStorageEnabled = true;
    view.rerender(routes());
    expect(screen.getByText('list.localStorageEnabled')).toBeTruthy();
    expect(screen.queryByText('list.goConfig')).toBeNull();

    mocks.loggedIn = true;
    view.rerender(routes());
    expect(screen.getByText('list.pageDescription')).toBeTruthy();
    expect(screen.queryByText('list.localStorageEnabled')).toBeNull();
  });

  it('keeps the page toolbar mounted while another resume page loads', async () => {
    const view = render(routes());
    expect(await screen.findByText('list.allResumes')).toBeTruthy();

    mocks.libraryState.loading = true;
    view.rerender(routes());

    expect(screen.getByText('list.allResumes')).toBeTruthy();
    expect(document.querySelector('[data-global-toolbar-content]')?.getAttribute('aria-busy')).toBe('true');
  });
});
