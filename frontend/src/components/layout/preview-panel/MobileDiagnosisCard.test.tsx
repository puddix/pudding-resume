import { createRef } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DiagnosisProvider } from '../../../context/DiagnosisContext';
import { createEmptyResumeData } from '../../../utils/resumeDraft';
import { DIAGNOSIS_CACHE_VERSION, getStorageKey, hashContent } from '../../../hooks/diagnosis/cache';
import { collectResumeText } from '../../../hooks/diagnosis/collectResumeText';
import { MobilePreviewToolbar } from './MobilePreviewToolbar';
import { DiagnosisSuggestionLayer } from './DiagnosisSuggestionLayer';

const data = { ...createEmptyResumeData(), summary: 'first second' };
const dispatch = vi.fn();
const uiDispatch = vi.fn();
vi.mock('../../../context/ResumeContext', () => ({
  useResume: () => ({ data, dataReady: true, dispatch }),
  useAppUI: () => ({ ui: {}, uiDispatch }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
vi.mock('../../../utils/i18n', () => ({ default: { t: (key: string) => key, language: 'en-US' } }));

const key = getStorageKey(null, 'en-US');
afterEach(() => {
  cleanup();
  localStorage.removeItem(key);
  vi.clearAllMocks();
});

function openSuggestions() {
  localStorage.setItem(key, JSON.stringify({
    cacheVersion: DIAGNOSIS_CACHE_VERSION,
    contentHash: hashContent(collectResumeText(data, 'en-US')),
    items: ['first', 'second'].map(id => ({
      id, original_text: id, suggestion: id, replacement: 'better', section_module: 'summary', issue_type: 'weak',
    })),
  }));
  const dock = document.createElement('div');
  document.body.appendChild(dock);
  render(
    <DiagnosisProvider>
      <MobilePreviewToolbar dockHost={dock} mobileCollapsed onMobileCollapsedChange={vi.fn()}>
        {() => null}
      </MobilePreviewToolbar>
      <DiagnosisSuggestionLayer mobile containerRef={createRef()} scale={1} />
    </DiagnosisProvider>,
    { container: dock },
  );
  fireEvent.click(screen.getByText('2'));
  expect(uiDispatch).toHaveBeenCalledWith({ type: 'SET_MOBILE_DOCK_MODE', payload: 'preview' });
}

it('advances after a replacement and clears the card and badge when finished', () => {
  openSuggestions();
  expect(screen.getByText('1 / 2')).toBeTruthy();
  fireEvent.click(screen.getByText('diagnosisPanel.popover.replace'));
  expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SUMMARY', payload: 'better second' });
  expect(screen.getByText('second')).toBeTruthy();
  fireEvent.click(screen.getByText('diagnosisPanel.popover.ignore'));
  expect(screen.queryByRole('region')).toBeNull();
  expect(document.querySelector('[data-diagnosis-trigger]')).toBeNull();
});

it('navigates with arrows and swipes and dismisses without losing results', () => {
  openSuggestions();
  const card = screen.getByRole('region');
  fireEvent.click(screen.getByLabelText('diagnosisPanel.popover.next'));
  expect(screen.getByText('second')).toBeTruthy();
  const swipe = (clientX: number, clientY: number) => {
    fireEvent.touchStart(card, { touches: [{ clientX: 0, clientY: 0 }] });
    fireEvent.touchEnd(card, { changedTouches: [{ clientX, clientY }] });
  };
  swipe(80, 0);
  expect(screen.getByText('first')).toBeTruthy();
  swipe(0, 80);
  expect(screen.queryByRole('region')).toBeNull();
  fireEvent.click(screen.getByText('2'));
  expect(screen.getByRole('region')).toBeTruthy();
  fireEvent.click(document.body);
  expect(screen.queryByRole('region')).toBeNull();
});
