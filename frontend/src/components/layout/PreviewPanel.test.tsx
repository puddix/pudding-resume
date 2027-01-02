import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createRef, useReducer } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResumeContext } from '../../context/ResumeContext';
import { resumeReducer } from '../../features/resume/model/resumeReducer';
import { DEFAULT_THEME, type EducationEntry } from '../../types/resume';
import { createEmptyResumeData } from '../../utils/resumeDraft';
import { AtsProvider } from '../../context/AtsContext';
import { analyzeAts } from '../../api/ai';
import { PreviewPanel } from './PreviewPanel';

const uiDispatch = vi.fn();
vi.mock('../../api/ai', () => ({ analyzeAts: vi.fn() }));
vi.mock('../common/Toast', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../context/AiTaskContext', () => ({
  useAiTask: () => ({ activeAiTask: null, requestAiTask: () => true, releaseAiTask: vi.fn() }),
}));

vi.mock('react-i18next', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'zh-CN' } }),
}));

vi.mock('../../context/ResumeContext', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../context/ResumeContext')>(),
  useAppUI: () => ({ ui: { theme: { ...DEFAULT_THEME, layoutId: 'centerline' }, zoom: 1 }, uiDispatch }),
  useHistory: () => ({ undo: vi.fn(), redo: vi.fn() }),
}));

vi.mock('../../context/DiagnosisContext', () => ({
  useDiagnosisContext: () => ({ items: [] }),
}));

// The canvas controls are independent of the toolbar shown for a text selection.
vi.mock('../preview/CanvasFloatingToolbar', () => ({ CanvasFloatingToolbar: () => null }));

const education: EducationEntry = {
  id: 'education-1',
  school: '示例大学',
  major: '计算机科学',
  degree: '',
  startDate: '2019-09',
  endDate: '2022-07',
  details: '获得奖学金。\n\n- 在校期间再次获得奖学金。',
};

function EducationCanvas({ dockHost, onZoomIn }: { dockHost?: HTMLDivElement; onZoomIn?: () => void }) {
  const [data, dispatch] = useReducer(resumeReducer, {
    ...createEmptyResumeData(),
    sectionConfig: { order: ['education'], hidden: [], titleOverrides: {} },
    education: [education],
  });
  return (
    <ResumeContext.Provider value={{ data, dispatch, dataReady: true, initialSettings: null }}>
      <AtsProvider>
        <PreviewPanel
          previewRef={createRef<HTMLDivElement>()}
          isExporting={false}
          isExportingPNG={false}
          isExportingMD={false}
          isExportingJSON={false}
          onExportPDF={vi.fn()}
          onExportPNG={vi.fn()}
          onExportMD={vi.fn()}
          onExportJSON={vi.fn()}
          isMobile={!!dockHost}
          dockHost={dockHost}
          canvasToolbar={{ zoom: 1, onZoomIn, activeAiTask: null } as React.ComponentProps<typeof PreviewPanel>['canvasToolbar']}
        />
      </AtsProvider>
    </ResumeContext.Provider>
  );
}

describe('PreviewPanel', () => {
  afterEach(() => {
    cleanup();
    window.getSelection()?.removeAllRanges();
    vi.unstubAllGlobals();
  });

  it('keeps ATS running outside the mobile style tab and restores the JD and results', async () => {
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
    const dockHost = document.createElement('div');
    render(<EducationCanvas dockHost={dockHost} />);
    const open = () => {
      fireEvent.click(within(dockHost).getByLabelText('previewToolbar.expand'));
      fireEvent.click(within(dockHost).getByLabelText('previewToolbar.atsCheck'));
      return screen.getByRole('dialog', { name: 'atsPanel.title' });
    };
    const dialog = open();
    expect(dialog.dataset.expanded).toBe('true');
    expect(screen.queryByText('atsPanel.emptyTitle')).toBeNull();
    fireEvent.click(screen.getByLabelText('atsPanel.collapseSheet'));
    expect(dialog.dataset.expanded).toBe('false');
    const jd = 'Frontend developer with React experience';
    fireEvent.change(screen.getByRole('textbox'), { target: { value: jd } });
    type Result = Awaited<ReturnType<typeof analyzeAts>>;
    let finish!: (result: Result) => void;
    let start!: () => void;
    vi.mocked(analyzeAts).mockImplementationOnce((_, _jd, _language, callbacks) => new Promise(resolve => {
      start = () => callbacks?.onStart?.();
      finish = resolve;
    }));
    fireEvent.click(screen.getByText('atsPanel.analyze'));
    expect(screen.queryByText('atsPanel.analyzing')).toBeNull();
    act(() => start());
    expect(screen.getByText('atsPanel.analyzing')).toBeTruthy();
    const handle = screen.getByLabelText('atsPanel.expandSheet');
    handle.setPointerCapture = vi.fn();
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 375, window.innerHeight / 2));
    const drag = (type: string, clientY: number) => fireEvent(handle, Object.assign(
      new MouseEvent(type, { bubbles: true, clientY }), { pointerId: 1, isPrimary: true },
    ));
    drag('pointerdown', 400);
    drag('pointermove', 480);
    drag('pointerup', 480);
    expect(screen.queryByRole('dialog')).toBeNull();
    await act(async () => finish({
      score: 85, summary: 'Strong match', matched_keywords: [], missing_keywords: [], format_issues: [],
      content_suggestions: [{ title: 'Skills', description: 'Add skills', severity: 'low', target_section: 'education' }],
    }));
    expect(open().dataset.expanded).toBe('true');
    expect(screen.getByDisplayValue(jd)).toBeTruthy();
    expect(screen.getByText('Strong match')).toBeTruthy();
    expect(uiDispatch).not.toHaveBeenCalledWith({ type: 'SET_RIGHT_PANEL_TAB', payload: 'ats' });
    fireEvent.click(screen.getByText('atsPanel.focusSection'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(uiDispatch).toHaveBeenCalledWith({ type: 'SET_MOBILE_DOCK_MODE', payload: 'edit' });
  });

  it('opens mobile preview controls in the dock and dismisses them with Escape', () => {
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
    const dockHost = document.createElement('div');
    const onZoomIn = vi.fn();
    render(<EducationCanvas dockHost={dockHost} onZoomIn={onZoomIn} />);
    const dock = within(dockHost);
    const toggle = dock.getByRole('button', { name: 'previewToolbar.expand' });
    fireEvent.click(toggle);
    const tools = dock.getByRole('group', { name: 'mobileDock.tools' });
    expect(within(tools).getAllByRole('button')).toHaveLength(12);
    const zoom = within(tools).getByRole('button', { name: 'previewToolbar.zoomIn' });
    fireEvent.click(zoom);
    expect(onZoomIn).toHaveBeenCalledOnce();
    fireEvent.keyDown(zoom, { key: 'Escape' });
    expect(dock.queryByRole('group')).toBeNull();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows the formatting toolbar and applies bold to the selected text in education details', async () => {
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
    const { container } = render(<EducationCanvas />);
    const preview = await waitFor(() => {
      const ready = container.querySelector<HTMLElement>('[data-pagination-state="ready"]');
      expect(ready).not.toBeNull();
      return ready!;
    });
    const line = within(preview).getByText(/在校期间再次获得奖学金/);
    const text = line.lastChild!;
    const start = text.textContent!.indexOf('奖学金');
    const range = document.createRange();
    Object.defineProperty(range, 'getBoundingClientRect', { value: () => new DOMRect(100, 100, 50, 20) });
    range.setStart(text, start);
    range.setEnd(text, start + '奖学金'.length);
    window.getSelection()!.addRange(range);
    fireEvent.mouseUp(line);

    fireEvent.click(await screen.findByRole('button', { name: 'B' }));

    expect(preview.querySelector('strong')?.textContent).toBe('奖学金');
    expect(within(preview).getByText('获得奖学金。').querySelector('strong')).toBeNull();
  });
});
