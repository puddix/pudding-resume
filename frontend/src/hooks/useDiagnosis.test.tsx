import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { selectOfficialAI, setPuddingAccount } from '../api/pudding';
import { ConfirmProvider } from '../components/common/ConfirmModal';
import { PuddingConfirmation } from '../components/PuddingConfirmation';
import { DiagnosisProgressDock } from '../components/layout/preview-panel/DiagnosisProgressDock';
import { DiagnosisProvider, useDiagnosisContext } from '../context/DiagnosisContext';
import { api } from '../utils/api';

vi.mock('../context/ResumeContext', () => ({
  useResume: () => ({ data: { summary: 'Experienced software engineer' }, dataReady: true }),
  useAppUI: () => ({ ui: {} }),
}));
vi.mock('../utils/api', () => ({
  api: { get: vi.fn() }, apiAssetUrl: (path: string) => path, getAuthToken: () => null,
}));

function Diagnosis() {
  const diagnosis = useDiagnosisContext();
  return (
    <>
      <button onClick={() => void diagnosis.runDiagnosis()}>Run</button>
      <span>{diagnosis.items[0]?.id}</span>
      <DiagnosisProgressDock />
    </>
  );
}

afterEach(() => {
  cleanup();
  setPuddingAccount();
  localStorage.clear();
  vi.unstubAllGlobals();
});

it('starts diagnosis progress after consent and keeps existing suggestions on cancellation', async () => {
  setPuddingAccount('alice');
  selectOfficialAI('alice', true);
  vi.mocked(api.get).mockResolvedValue({ official: true, wallet: { balance: 10 }, prices: { diagnose: 2 } });
  let finish!: (response: Response) => void;
  const fetch = vi.fn(() => new Promise<Response>(resolve => { finish = resolve; }));
  vi.stubGlobal('fetch', fetch);
  render(
    <ConfirmProvider>
      <PuddingConfirmation />
      <DiagnosisProvider><Diagnosis /></DiagnosisProvider>
    </ConfirmProvider>,
  );
  fireEvent.click(screen.getByText('Run'));
  await screen.findByRole('alertdialog');
  expect(screen.queryByRole('status')).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /确认使用|Continue/ }));
  await screen.findByRole('status');
  expect(fetch).toHaveBeenCalledTimes(1);
  await act(async () => finish(new Response('event: result\ndata: {"items":[{"id":"suggestion"}]}\n\n')));
  expect(screen.getByText('suggestion')).toBeTruthy();
  fireEvent.click(screen.getByText('Run'));
  await screen.findByRole('alertdialog');
  await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
  expect(screen.getByText('suggestion')).toBeTruthy();
  expect(fetch).toHaveBeenCalledTimes(1);
});
