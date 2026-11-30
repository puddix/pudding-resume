import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createRef, useReducer } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResumeContext } from '../../context/ResumeContext';
import { resumeReducer } from '../../features/resume/model/resumeReducer';
import { DEFAULT_THEME, type EducationEntry } from '../../types/resume';
import { createEmptyResumeData } from '../../utils/resumeDraft';
import { PreviewPanel } from './PreviewPanel';

vi.mock('react-i18next', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'zh-CN' } }),
}));

vi.mock('../../context/ResumeContext', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../context/ResumeContext')>(),
  useAppUI: () => ({ ui: { theme: { ...DEFAULT_THEME, layoutId: 'centerline' }, zoom: 1 }, uiDispatch: vi.fn() }),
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

function EducationCanvas() {
  const [data, dispatch] = useReducer(resumeReducer, {
    ...createEmptyResumeData(),
    sectionConfig: { order: ['education'], hidden: [], titleOverrides: {} },
    education: [education],
  });
  return (
    <ResumeContext.Provider value={{ data, dispatch, dataReady: true, initialSettings: null }}>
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
        canvasToolbar={{} as React.ComponentProps<typeof PreviewPanel>['canvasToolbar']}
      />
    </ResumeContext.Provider>
  );
}

describe('PreviewPanel text formatting', () => {
  afterEach(() => {
    cleanup();
    window.getSelection()?.removeAllRanges();
    vi.unstubAllGlobals();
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
