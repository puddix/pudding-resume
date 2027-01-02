import { createRef, useReducer } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AppProvider, HistoryProvider, ResumeContext } from '../../context/ResumeContext';
import type { CanvasToolbarActions } from '../../components/preview/CanvasFloatingToolbar';
import { resumeReducer } from '../../features/resume/model/resumeReducer';
import { createEmptyResumeData } from '../../utils/resumeDraft';
import { EditorReadyLayout } from './EditorShell';
import { translateResumeToEnglish } from '../../api/ai';

const undoDiagnosis = vi.fn(() => true);
let toolbar: CanvasToolbarActions;
vi.mock('../../components/layout/SplitLayout', () => ({
  SplitLayout: ({ canvasToolbar }: { canvasToolbar: CanvasToolbarActions }) => {
    toolbar = canvasToolbar;
    return null;
  },
}));
vi.mock('../../context/DiagnosisContext', () => ({
  useDiagnosisContext: () => ({ items: [], canUndoLastAction: true, undoLastAction: undoDiagnosis }),
}));
vi.mock('../../context/AtsContext', () => ({ useAtsContext: () => ({}) }));
vi.mock('../../context/AiTaskContext', () => ({
  useAiTask: () => ({ activeAiTask: null, requestAiTask: () => true, releaseAiTask: vi.fn() }),
}));
vi.mock('../../components/common/Toast', () => ({ useToast: () => ({}) }));
vi.mock('../../components/common/ConfirmModal', () => ({ useConfirm: () => ({ confirm: async () => true }) }));
vi.mock('../../components/common/SaveSync', () => ({ triggerSave: vi.fn() }));
vi.mock('../../api/ai', () => ({
  translateResumeToEnglish: vi.fn(async () => ({ resume_data: { ...createEmptyResumeData(), summary: 'Translated' } })),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }) }));
vi.mock('../../utils/i18n', () => ({ default: { t: (key: string) => key } }));

function Editor() {
  const [data, dispatch] = useReducer(resumeReducer, { ...createEmptyResumeData(), summary: '原文' });
  const noop = vi.fn();
  return (
    <AppProvider>
      <ResumeContext.Provider value={{ data, dispatch, dataReady: true, initialSettings: null }}>
        <HistoryProvider>
          <span>{data.summary}</span>
          <EditorReadyLayout
            previewRef={createRef()} onBack={noop} isExporting={false} isExportingPNG={false}
            isExportingMD={false} isExportingJSON={false} exportPDF={noop} exportWord={noop}
            exportPNG={noop} exportMarkdown={noop} exportJSON={noop} handlePageCountChange={noop}
            autoFitActive={false} isAutoFitting={false} handleZoomOut={noop} handleResetZoom={noop}
            handleZoomIn={noop} handleToggleAutoFit={noop} handleFitToWidth={noop} handleRunAiCheck={noop}
          />
        </HistoryProvider>
      </ResumeContext.Provider>
    </AppProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('shows progress only after translation starts and clears it on abort', async () => {
  let start!: () => void;
  let abort!: () => void;
  vi.mocked(translateResumeToEnglish).mockImplementationOnce((_, callbacks) => new Promise((_, reject) => {
    start = () => callbacks?.onStart?.();
    abort = () => reject(new DOMException('Cancelled', 'AbortError'));
  }));
  render(<Editor />);
  await act(async () => { void toolbar.onTranslateResume(); });
  expect(toolbar.isTranslating).toBe(false);
  expect(screen.queryByText('translation.loadingTitle')).toBeNull();
  act(() => start());
  expect(toolbar.isTranslating).toBe(true);
  expect(screen.getByText('translation.loadingTitle')).toBeTruthy();
  await act(async () => abort());
  expect(toolbar.isTranslating).toBe(false);
  expect(screen.queryByText('translation.loadingTitle')).toBeNull();
});

it('dismisses translation success like export and lets the toolbar undo before older diagnosis actions', async () => {
  vi.useFakeTimers();
  render(<Editor />);
  await act(async () => { await toolbar.onTranslateResume(); });
  expect(screen.getByText('Translated')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
  act(() => vi.advanceTimersByTime(2599));
  expect(screen.getByText('translation.successTitle')).toBeTruthy();
  act(() => vi.advanceTimersByTime(1));
  expect(screen.queryByText('translation.successTitle')).toBeNull();
  act(() => toolbar.onUndo());
  expect(undoDiagnosis).not.toHaveBeenCalled();
  expect(screen.getByText('原文')).toBeTruthy();
  act(() => toolbar.onRedo());
  expect(screen.getByText('Translated')).toBeTruthy();
});
