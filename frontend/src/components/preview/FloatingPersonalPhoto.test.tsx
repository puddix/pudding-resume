import { fireEvent,render,screen } from '@testing-library/react';
import { beforeAll,beforeEach,describe,expect,it,vi } from 'vitest';
import { DEFAULT_THEME } from '../../types/resume';
import { createEmptyResumeData } from '../../utils/resumeDraft';
import { FloatingPersonalPhoto } from './FloatingPersonalPhoto';
import { PhotoInteractionProvider } from './PhotoInteractionContext';

const mockedResume = vi.hoisted(() => ({
  data: null as unknown,
  theme: null as unknown,
  uiDispatch: vi.fn(),
}));

vi.mock('react-i18next', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-i18next')>(),
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'zh-CN' },
  }),
}));

vi.mock('../../context/ResumeContext', () => ({
  useResume: () => ({ data: mockedResume.data }),
  useAppUI: () => ({
    ui: { theme: mockedResume.theme },
    uiDispatch: mockedResume.uiDispatch,
  }),
}));

beforeAll(() => {
  class TestPointerEvent extends MouseEvent {
    pointerId: number;

    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
    }
  }

  vi.stubGlobal('PointerEvent', TestPointerEvent);
});

describe('FloatingPersonalPhoto', () => {
  beforeEach(() => {
    const data = createEmptyResumeData();
    mockedResume.data = {
      ...data,
      personalInfo: {
        ...data.personalInfo,
        photoUrl: '/images/avatar.jpg',
      },
    };
    mockedResume.theme = {
      ...DEFAULT_THEME,
      layoutId: 'skyveil',
      personalHeader: {
        ...DEFAULT_THEME.personalHeader,
        photoStyle: { width: 90, height: 120, borderRadius: 8 },
        photoStyleCustomized: true,
        photoPlacement: 'floating',
        photoPosition: { x: 620, y: 60, pageIndex: 0, layoutId: 'skyveil' },
      },
    };
    mockedResume.uiDispatch.mockClear();
  });

  function renderSelectedPhoto() {
    return render(
      <PhotoInteractionProvider
        enabled
        selected
        onSelect={vi.fn()}
        onDeselect={vi.fn()}
      >
        <div className="resume-paper">
          <FloatingPersonalPhoto pageIndex={0} />
        </div>
      </PhotoInteractionProvider>,
    );
  }

  it('shows proportional resize handles at both selected corners', () => {
    const { container } = renderSelectedPhoto();

    expect(container.querySelector('[data-photo-resize-handle="top-right"]')).not.toBeNull();
    expect(container.querySelector('[data-photo-resize-handle="bottom-left"]')).not.toBeNull();
    expect(screen.getAllByRole('button', { name: 'photo.resize' })).toHaveLength(2);
  });

  it('commits an aspect-ratio-preserving resize from the top-right handle', () => {
    const { container } = renderSelectedPhoto();
    const paper = container.querySelector<HTMLElement>('.resume-paper');
    const handle = container.querySelector<HTMLButtonElement>('[data-photo-resize-handle="top-right"]');
    expect(paper).not.toBeNull();
    expect(handle).not.toBeNull();
    if (!paper || !handle) return;

    Object.defineProperties(paper, {
      offsetWidth: { configurable: true, value: 794 },
      offsetHeight: { configurable: true, value: 1123 },
    });
    paper.getBoundingClientRect = vi.fn(() => ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 794,
      bottom: 1123,
      width: 794,
      height: 1123,
      toJSON: () => ({}),
    }));
    handle.setPointerCapture = vi.fn();
    handle.hasPointerCapture = vi.fn(() => true);
    handle.releasePointerCapture = vi.fn();

    fireEvent.pointerDown(handle, { button: 0, pointerId: 7, clientX: 710, clientY: 60 });
    fireEvent.pointerMove(handle, { pointerId: 7, clientX: 740, clientY: 20 });
    fireEvent.pointerUp(handle, { pointerId: 7, clientX: 740, clientY: 20 });

    expect(mockedResume.uiDispatch).toHaveBeenCalledWith({
      type: 'SET_PERSONAL_HEADER',
      payload: {
        photoPlacement: 'floating',
        photoPosition: { x: 620, y: 20, pageIndex: 0, layoutId: 'skyveil' },
        photoStyle: { width: 120, height: 160, borderRadius: 8 },
        photoStyleCustomized: true,
      },
    });
  });
});
