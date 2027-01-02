import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { ResumeContext } from '../context/ResumeContext';
import { useAtsAnalysis } from '../hooks/useAtsAnalysis';
import { ConfirmProvider } from '../components/common/ConfirmModal';
import { PuddingConfirmation } from '../components/PuddingConfirmation';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../utils/api';
import { aiPolish, aiService, translateResumeToEnglish } from './ai';
import { createEmptyResumeData } from '../utils/resumeDraft';
import { selectOfficialAI, setPuddingAccount, usesOfficialAI } from './pudding';

vi.mock('../utils/api', () => ({
  api: { get: vi.fn(), post: vi.fn() }, apiAssetUrl: (path: string) => path, getAuthToken: () => null,
}));
vi.mock('../utils/aiConfig', () => ({
  getAIConfig: () => ({ baseUrl: 'https://custom.example', apiKey: 'private', modelName: 'custom' }),
  assertAIConfig: vi.fn(),
}));

describe('Pudding billing', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    setPuddingAccount();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  function setup(balance: number) {
    setPuddingAccount('alice');
    selectOfficialAI('alice', true);
    vi.mocked(api.get).mockResolvedValue({ official: true, wallet: { balance }, prices: { polish: 1, service: 3, translate: 2, ats: 2 } });
    render(<ConfirmProvider><PuddingConfirmation /></ConfirmProvider>);
  }

  it('keeps ATS idle until consent and allows retry after cancellation', async () => {
    setup(10);
    const resume = { data: createEmptyResumeData(), dispatch: vi.fn(), dataReady: true, initialSettings: null };
    const { result } = renderHook(() => useAtsAnalysis(), {
      wrapper: ({ children }) => <ResumeContext.Provider value={resume}>{children}</ResumeContext.Provider>,
    });
    const jd = 'Frontend developer with React experience';
    act(() => result.current.setJobDescription(jd));
    let finish!: (response: Response) => void;
    const fetch = vi.fn(() => new Promise<Response>(resolve => { finish = resolve; }));
    vi.stubGlobal('fetch', fetch);
    const first = result.current.runAnalysis();
    await screen.findByRole('alertdialog');
    expect(result.current).toMatchObject({ loading: false, progress: 0, progressStage: null });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(await first).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ loading: false, jobDescription: jd, history: [], error: null });

    const retry = result.current.runAnalysis();
    fireEvent.click(await screen.findByRole('button', { name: /确认使用|Continue/ }));
    await waitFor(() => expect(result.current.loading).toBe(true));
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish(new Response('event: result\ndata: {"result":{"score":85}}\n\n'));
      expect(await retry).toBe(true);
    });
    expect(result.current).toMatchObject({ loading: false, progress: 100, result: { score: 85 } });
  });

  it('never starts translation while awaiting consent or after cancellation', async () => {
    setup(36);
    const onStart = vi.fn();
    const request = translateResumeToEnglish(createEmptyResumeData(), { onStart });
    await screen.findByRole('alertdialog');
    expect(onStart).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'Escape' });
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    expect(onStart).not.toHaveBeenCalled();
  });

  it('confirms the latest price and omits custom model credentials', async () => {
    setup(10);
    const request = aiService('resume text');
    const dialog = await screen.findByRole('alertdialog', { name: /AI 导入|AI import/ });
    expect(dialog.textContent).toMatch(/3 (布丁|Pudding)/);
    expect(dialog.textContent).toContain('10 → 7');
    expect(dialog.textContent).toMatch(/自动退还|automatically refunded/);
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /确认使用|Continue/ }));
    await request;
    expect(api.post).toHaveBeenCalledWith('/api/ai/service', {
      prompt: 'resume text', pudding: { price: 3, request_id: expect.any(String) },
    });
  });

  it('never calls the provider on cancellation or insufficient balance', async () => {
    setup(1);
    const request = aiPolish('text here');
    await screen.findByRole('alertdialog');
    fireEvent.keyDown(document, { key: 'Escape' });
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    await expect(aiService('resume text')).rejects.toThrow();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('discards consent if the account changed while the dialog was open', async () => {
    setup(10);
    const request = aiService('resume text');
    await screen.findByRole('alertdialog');
    setPuddingAccount('bob');
    fireEvent.click(screen.getByRole('button', { name: /确认使用|Continue/ }));
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    expect(api.post).not.toHaveBeenCalled();
  });

  it('keeps custom AI free across accounts', async () => {
    setup(10);
    setPuddingAccount('bob');
    expect(usesOfficialAI()).toBe(false);
    await aiPolish('text here');
    expect(api.get).not.toHaveBeenCalled();
    expect(api.post).toHaveBeenCalledWith('/api/ai/polish', expect.objectContaining({ api_key: 'private' }));
  });
});
