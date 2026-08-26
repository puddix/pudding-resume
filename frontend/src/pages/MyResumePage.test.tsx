import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResumeData } from '../types/resume';
import type { DisplayResume } from './my-resume/useResumeLibrary';

const mocks = vi.hoisted(() => ({
  libraryState: {
    resumes: [] as DisplayResume[],
    loading: false,
    totalResumeCount: 0,
    error: null as string | null,
    scrollContainerRef: { current: null },
    refreshList: vi.fn(),
    removeResumeFromList: vi.fn(),
    addResumeToList: vi.fn(),
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ isLoggedIn: true, sessionLoading: false }),
  isLocalStorageEnabled: () => false,
}));
vi.mock('../components/auth/NavbarAuth', () => ({ NavbarAuth: () => null }));
vi.mock('../components/common/LogoIcon', () => ({ default: () => null }));
vi.mock('../components/common/TopNavLinks', () => ({ TopNavLinks: () => null }));
vi.mock('../components/import/ImportButton', () => ({ ImportButton: () => null }));
vi.mock('../components/resume/CreateResumeModal', () => ({ CreateResumeModal: () => null }));
vi.mock('../components/template/TemplatePagination', () => ({ TemplatePagination: () => null }));
vi.mock('./my-resume/useResumeLibrary', () => ({
  useResumeLibrary: () => mocks.libraryState,
}));
vi.mock('./my-resume/ResumeCard', () => ({
  ResumeCard: ({ resume }: { resume: DisplayResume }) => <div>{resume.name}</div>,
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
    openSettings: vi.fn(),
  }),
}));
vi.mock('./my-resume/ResumeActionsMenu', () => ({ ResumeActionsMenu: () => null }));
vi.mock('./my-resume/ResumeRenamePopover', () => ({ ResumeRenamePopover: () => null }));

import MyResumePage from './MyResumePage';

const resume: DisplayResume = {
  id: 'resume-1',
  name: '我的简历一',
  content: {} as ResumeData,
  updated_at: '2026-08-26T00:00:00.000Z',
  source: 'cloud',
  _hasCloud: true,
  _hasLocal: false,
};

describe('MyResumePage pagination loading', () => {
  beforeEach(() => {
    mocks.libraryState.resumes = [resume];
    mocks.libraryState.loading = false;
    mocks.libraryState.totalResumeCount = 16;
    mocks.libraryState.error = null;
  });

  it('keeps the page toolbar mounted while another resume page loads', () => {
    const view = render(<MemoryRouter><MyResumePage /></MemoryRouter>);
    expect(screen.getByText('list.allResumes')).toBeTruthy();

    mocks.libraryState.loading = true;
    view.rerender(<MemoryRouter><MyResumePage /></MemoryRouter>);

    expect(screen.getByText('list.allResumes')).toBeTruthy();
    expect(document.querySelector('[data-global-toolbar-content]')?.getAttribute('aria-busy')).toBe('true');
  });
});
