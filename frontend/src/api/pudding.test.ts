import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../utils/api';
import { aiPolish, aiService } from './ai';
import { selectOfficialAI, setPuddingAccount, usesOfficialAI } from './pudding';

vi.mock('../utils/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../utils/aiConfig', () => ({
  getAIConfig: () => ({ baseUrl: 'https://custom.example', apiKey: 'private', modelName: 'custom' }),
  assertAIConfig: vi.fn(),
}));

describe('Pudding billing', () => {
  afterEach(() => {
    localStorage.clear();
    setPuddingAccount();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  function setup(balance: number, consent: boolean) {
    setPuddingAccount('alice');
    selectOfficialAI('alice', true);
    vi.mocked(api.get).mockResolvedValue({ official: true, wallet: { balance }, prices: { polish: 1, service: 3 } });
    return vi.spyOn(window, 'confirm').mockReturnValue(consent);
  }

  it('confirms the latest price and omits custom model credentials', async () => {
    const confirm = setup(10, true);
    await aiService('resume text');
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('10 → 7'));
    expect(api.post).toHaveBeenCalledWith('/api/ai/service', {
      prompt: 'resume text', pudding: { price: 3, request_id: expect.any(String) },
    });
  });

  it('never calls the provider on cancellation or insufficient balance', async () => {
    const confirm = setup(1, false);
    await expect(aiPolish('text here')).rejects.toMatchObject({ name: 'AbortError' });
    await expect(aiService('resume text')).rejects.toThrow();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('keeps custom AI free across accounts', async () => {
    setup(10, true);
    setPuddingAccount('bob');
    expect(usesOfficialAI()).toBe(false);
    await aiPolish('text here');
    expect(api.get).not.toHaveBeenCalled();
    expect(api.post).toHaveBeenCalledWith('/api/ai/polish', expect.objectContaining({ api_key: 'private' }));
  });
});
