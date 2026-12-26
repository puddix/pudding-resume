import i18n from '../i18n';
import type { ResumeData } from '../../types/resume';
import type { ImportProgressCallback, ImportResult } from './types';
import { ensureDefaults } from './validation';

export async function importFromMarkdown(file: File, onProgress?: ImportProgressCallback): Promise<ImportResult> {
  onProgress?.({ stage: 'reading', progress: 8 });
  const text = await file.text();

  if (!text.trim()) {
    throw new Error(i18n.t('import.error.markdownEmpty', { ns: 'resume' }));
  }

  const resumeName = file.name.replace(/\.md$/i, '');

  // 调用 AI 智能解析
  const resumeData = await parseTextWithAI(text, onProgress);

  return { resumeData, resumeName };
}

/**
 * 使用 AI fill 接口将纯文本解析为结构化的 ResumeData
 */
export async function parseTextWithAI(text: string, onProgress?: ImportProgressCallback): Promise<ResumeData> {
  // 动态导入 AI 接口，避免循环依赖
  const { aiService } = await import('../../api/ai');

  try {
    onProgress?.({ stage: 'parsing', progress: 62 });
    const result = await aiService(text, i18n.language || 'zh-CN');
    onProgress?.({ stage: 'normalizing', progress: 84 });
    const normalized = ensureDefaults(result.resume_data);
    onProgress?.({ stage: 'normalizing', progress: 90 });
    return normalized;
  } catch (error) {
    const message = error instanceof Error ? error.message : i18n.t('import.error.aiParseFailed', { ns: 'resume' });
    throw new Error(i18n.t('import.error.smartParseFailed', { ns: 'resume', message }));
  }
}
