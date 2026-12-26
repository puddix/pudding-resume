import { api } from '../utils/api';
import { assertAIConfig, getAIConfig } from '../utils/aiConfig';

export interface PromptItem {
  key: string;
  default: string;
  rules: string;
  published: string;
  draft: string;
  revision: number;
  version: number;
}

export interface PromptVersion {
  version: number;
  content: string;
  author: string;
  created_at: string;
}

export interface PromptCatalog {
  items: PromptItem[];
  official_model: string;
}

export interface PreviewResult {
  output: string;
  valid: boolean;
  latency_ms: number;
  total_tokens: number;
  usage_known: boolean;
  model: string;
}

export type PromptAction = 'draft' | 'discard' | 'publish' | 'rollback';
const path = '/api/admin/ai-prompts';

export const fetchPrompts = () => api.get<PromptCatalog>(path);
export const fetchVersions = (key: string) => api.get<PromptVersion[]>(path + '/' + key + '/history');

export function updatePrompt(item: PromptItem, action: PromptAction, content?: string, version?: number) {
  return api.put<PromptItem>(path + '/' + item.key, { action, revision: item.revision, content, version });
}

export async function previewPrompt(key: string, body: {
  input: string;
  job: string;
  section: string;
  content: string;
  official: boolean;
}) {
  const url = path + '/' + key + '/test';
  if (body.official) return api.post<PreviewResult>(url, body);
  const config = getAIConfig();
  assertAIConfig(config);
  return api.post<PreviewResult>(url, {
    ...body, api_url: config.baseUrl, api_key: config.apiKey, model: config.modelName,
  });
}
