import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { ToastProvider } from '../../components/common/Toast';
import { ConfirmProvider } from '../../components/common/ConfirmModal';
import AIPromptsPage from './AIPromptsPage';

const item = { key: 'polish', default: 'builtin', rules: 'return Markdown', published: 'builtin', draft: '', revision: 0, version: 1 };
const response = (data: unknown) => new Response(JSON.stringify(data));
function setup(items = [item]) {
  const fetcher = vi.fn().mockResolvedValueOnce(response({ items, official_model: 'mock' }));
  vi.stubGlobal('fetch', fetcher);
  render(<ConfirmProvider><ToastProvider><AIPromptsPage /></ToastProvider></ConfirmProvider>);
  return fetcher;
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('AI prompt management', () => {
  it('groups language variants and keeps edits when a switch is cancelled', async () => {
    setup([item, { ...item, key: 'import-zh' }, { ...item, key: 'import-en', published: 'English prompt' }]);
    const group = await screen.findByRole('group', { name: 'AI 功能' });
    expect(within(group).getAllByRole('button')).toHaveLength(2);
    fireEvent.click(within(group).getByRole('button', { name: '简历导入' }));
    fireEvent.click(screen.getByRole('button', { name: '英文' }));
    expect(screen.getByLabelText('业务提示词')).toHaveValue('English prompt');
    fireEvent.change(screen.getByLabelText('业务提示词'), { target: { value: 'edits' } });
    fireEvent.click(screen.getByRole('button', { name: '中文' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(screen.getByLabelText('业务提示词')).toHaveValue('edits');
    expect(screen.getByRole('button', { name: '英文' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('saves a draft, publishes after confirmation and loads the default into the editor', async () => {
    const fetcher = setup();
    const editor = await screen.findByLabelText('业务提示词');
    fireEvent.change(editor, { target: { value: 'new content' } });
    fetcher.mockResolvedValueOnce(response({ ...item, draft: 'new content', revision: 1 }));
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }));
    await screen.findByText('已保存草稿');
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ action: 'draft', content: 'new content', revision: 0 });
    fireEvent.click(screen.getByRole('button', { name: '发布' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(fetcher).toHaveBeenCalledTimes(2);
    fetcher.mockResolvedValueOnce(response({ ...item, published: 'new content', revision: 2, version: 2 }));
    fireEvent.click(within(dialog).getByRole('button', { name: '发布' }));
    await screen.findByText('已发布 v2');
    expect(JSON.parse(fetcher.mock.calls[2][1].body)).toEqual({ action: 'publish', content: 'new content', revision: 1 });
    fireEvent.click(screen.getByRole('button', { name: '载入系统默认' }));
    expect(editor).toHaveValue('builtin');
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('compares both versions using the same sample without persisting edits', async () => {
    const fetcher = setup();
    fireEvent.change(await screen.findByLabelText('业务提示词'), { target: { value: 'preview' } });
    const result = { valid: true, latency_ms: 50, total_tokens: 123, usage_known: true, model: 'mock' };
    fetcher.mockResolvedValueOnce(response({ ...result, output: 'first' }))
      .mockResolvedValueOnce(response({ ...result, output: 'second' }));
    fireEvent.click(screen.getByRole('button', { name: '与线上版本对比' }));
    await waitFor(() => expect(screen.getAllByText('通过基础格式校验')).toHaveLength(2));
    const requests = fetcher.mock.calls.slice(1);
    expect(requests.every(([url]) => url.endsWith('/api/admin/ai-prompts/polish/test'))).toBe(true);
    const [live, edited] = requests.map(([, options]) => JSON.parse(options.body));
    expect(live).toMatchObject({ official: true, content: 'builtin' });
    expect(edited).toEqual({ ...live, content: 'preview' });
    expect(edited.api_key).toBeUndefined();
  });
});
