import { cleanup,fireEvent,render,screen } from '@testing-library/react';
import { afterEach,beforeAll,describe,expect,it,vi } from 'vitest';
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
  afterEach(cleanup);

  function renderSelectedPhoto(layoutId = 'skyveil', pageMargin = DEFAULT_THEME.pageMargin) {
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
      layoutId,
      pageMargin,
      personalHeader: {
        ...DEFAULT_THEME.personalHeader,
        photoStyle: { width: 90, height: 120, borderRadius: 8 },
        photoStyleCustomized: true,
        photoPlacement: 'floating',
        photoPosition: { x: 620, y: 60, pageIndex: 0, layoutId },
      },
    };
    mockedResume.uiDispatch.mockClear();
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

  it.each([
    ['azure-sidebar', 10, 30.24],
    ['left-sidebar-two-column', 20, 41.57],
  ] as const)('snaps to column padding and vertical page margins for %s', (layoutId, margin, rightInset) => {
    const { container } = renderSelectedPhoto(layoutId, margin);
    const paper = container.querySelector<HTMLElement>('.resume-paper')!;
    const photo = container.querySelector<HTMLElement>('[data-floating-personal-photo]')!;
    Object.defineProperties(paper, {
      offsetWidth: { value: 794 },
      offsetHeight: { value: 1123 },
    });
    paper.insertAdjacentHTML('beforeend', `
      <aside class="left-sidebar-two-column-sidebar" style="padding-left:24.57px"></aside>
      <main class="left-sidebar-two-column-main" style="padding-right:${rightInset}px"></main>
    `);
    photo.setPointerCapture = vi.fn();
    fireEvent.pointerDown(photo, { button: 0, pointerId: 1, clientX: 620, clientY: 60 });
    const top = Math.round(margin * 96 / 25.4);
    const dragTo = (clientX: number) =>
      fireEvent.pointerMove(photo, { pointerId: 1, clientX, clientY: top + 2 });
    dragTo(28);
    expect(photo.style.left).toBe('25px');
    expect(photo.style.top).toBe(`${top}px`);
    expect(document.querySelector('[data-photo-alignment="left"]')).not.toBeNull();
    dragTo(350);
    expect(photo.style.left).toBe('352px');
    const right = 794 - rightInset;
    dragTo(Math.round(right) - 93);
    expect(photo.style.left).toBe(`${Math.round(right) - 90}px`);
    const guide = document.querySelector<HTMLElement>('[data-photo-alignment="right"]')!;
    expect(parseFloat(guide.style.left) + 0.5).toBeCloseTo(right);
  });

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
