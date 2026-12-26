import { beforeEach, describe, expect, it, vi } from 'vitest';
import { aiService } from '../../api/ai';
import { parseTextWithAI } from './markdown';

vi.mock('../../api/ai', () => ({
  aiService: vi.fn(),
}));

const mockedAIService = vi.mocked(aiService);

describe('AI resume import schema', () => {
  beforeEach(() => {
    mockedAIService.mockReset();
  });

  it('reports AI parsing and structure normalization progress', async () => {
    mockedAIService.mockResolvedValue({
      resume_data: {
        personalInfo: { fullName: 'Pudding' },
      },
    } as never);
    const updates: Array<{ stage: string; progress: number }> = [];

    await parseTextWithAI('Pudding resume content', (update) => updates.push(update));

    expect(updates).toEqual([
      { stage: 'parsing', progress: 62 },
      { stage: 'normalizing', progress: 84 },
      { stage: 'normalizing', progress: 90 },
    ]);
  });

  it('sends only raw text and language so the server owns the prompt', async () => {
    mockedAIService.mockResolvedValue({ resume_data: {} } as never);

    await parseTextWithAI('Pudding resume content');

    expect(mockedAIService).toHaveBeenCalledWith('Pudding resume content', expect.any(String));
  });
});
