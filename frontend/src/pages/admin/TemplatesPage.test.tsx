import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  batchDeleteAdminTemplates, fetchAdminTemplates, importAdminTemplates, publishAllAdminTemplateDrafts, createAdminTemplateCategory,
} from '../../api/admin';
import { ConfirmProvider } from '../../components/common/ConfirmModal';
import { invalidateResumeTemplateLibraryCache } from '../../components/template/ResumeTemplateLibrary';
import admin from '../../locales/zh-CN/admin.json';
import common from '../../locales/zh-CN/common.json';
import type { AdminTemplateItem } from '../../types/admin';
import AdminTemplatesPage from './TemplatesPage';

vi.mock('../../api/admin', () => ({
  batchDeleteAdminTemplates: vi.fn(),
  fetchAdminTemplates: vi.fn(),
  fetchAdminTemplateCategories: vi.fn().mockResolvedValue([]),
  createAdminTemplateCategory: vi.fn(),
  importAdminTemplates: vi.fn(),
  publishAllAdminTemplateDrafts: vi.fn(),
}));
vi.mock('../../api/templates', () => ({ getThemeLibraries: vi.fn().mockResolvedValue([]) }));
vi.mock('../../components/template/ResumeTemplateLibrary', () => ({
  invalidateResumeTemplateLibraryCache: vi.fn(),
}));
vi.mock('../../utils/modalScrollLock', () => ({ lockModalScroll: () => () => undefined }));
const showToast = vi.fn();
vi.mock('../../components/common/Toast', () => ({ useToast: () => ({ showToast }) }));

const fixtures: AdminTemplateItem[] = Array.from({ length: 11 }, (_, index) => ({
  id: `template-${index + 1}`,
  name: `模板 ${index + 1}`,
  categories: [],
  category_ids: [],
  content: {} as AdminTemplateItem['content'],
  default_theme_id: 'classic',
  status: index === 0 ? 'published' : 'draft',
  sort_order: index,
  created_at: '',
  updated_at: '',
}));

function templateFile(filename: string) {
  const json = JSON.stringify({
    categories: ['通用'],
    layout_id: 'classic',
    content: { personalInfo: {}, education: [], workExperience: [], projects: [], skills: '' },
  });
  return Object.assign(new File([json], filename), { text: async () => json });
}

describe('AdminTemplatesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let templates = [...fixtures];
    vi.mocked(fetchAdminTemplates).mockImplementation(async ({ page = 1, size = 10, search, status }) => {
      const matching = templates.filter((item) => (!search || item.name.includes(search)) && (!status || item.status === status));
      return { templates: matching.slice((page - 1) * size, page * size), total: matching.length, page, size };
    });
    vi.mocked(batchDeleteAdminTemplates).mockImplementation(async (ids) => {
      const previousCount = templates.length;
      templates = templates.filter((item) => !ids.includes(item.id));
      return { count: previousCount - templates.length };
    });
    vi.mocked(publishAllAdminTemplateDrafts).mockImplementation(async () => {
      const count = templates.filter((item) => item.status === 'draft').length;
      templates = templates.map((item) => item.status === 'draft' ? { ...item, status: 'published' } : item);
      return { count };
    });
    vi.mocked(importAdminTemplates).mockImplementation(async (templates) => ({
      message: '', count: templates.length,
    }));
  });

  afterEach(cleanup);

  async function renderPage() {
    const i18n = createInstance();
    await i18n.init({ lng: 'zh-CN', resources: { 'zh-CN': { admin, common } } });
    const user = userEvent.setup();
    render(<I18nextProvider i18n={i18n}><ConfirmProvider><AdminTemplatesPage /></ConfirmProvider></I18nextProvider>);
    await screen.findByRole('checkbox', { name: '选择模板 模板 1' });
    return user;
  }

  it('saves a category with a custom slug and refreshes the library', async () => {
    const input = { name: '设计', slug: 'design', status: 'disabled' as const, sort_order: 1 };
    vi.mocked(createAdminTemplateCategory).mockResolvedValue({ category: { ...input, id: '1', created_at: '', updated_at: '' } });
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: '分类管理' }));
    await user.click(screen.getByRole('button', { name: '新增分类' }));
    await user.type(screen.getByLabelText('分类名称'), input.name);
    const slug = screen.getByPlaceholderText('留空自动生成');
    await user.type(slug, 'INVALID');
    expect(screen.getByRole('button', { name: '保存' })).toBeDisabled();
    await user.clear(slug);
    await user.type(slug, input.slug);
    await user.click(screen.getByLabelText('启用'));
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(await screen.findByText('design')).toBeInTheDocument();
    expect(createAdminTemplateCategory).toHaveBeenCalledWith(input);
    expect(invalidateResumeTemplateLibraryCache).toHaveBeenCalled();
  });

  it('imports multiple files dropped onto the page in one request', async () => {
    await renderPage();
    const target = document.body;
    const dataTransfer = { types: ['Files'], files: [templateFile('模板 A.json'), templateFile('模板 B.JSON')], dropEffect: 'none' };
    fireEvent.dragEnter(target, { dataTransfer });
    expect(fireEvent.dragOver(target, { dataTransfer })).toBe(false);
    expect(dataTransfer.dropEffect).toBe('copy');
    expect(screen.getByText('松开即可导入 JSON 文件')).toBeInTheDocument();

    expect(fireEvent.drop(target, { dataTransfer })).toBe(false);
    fireEvent.drop(target, { dataTransfer });
    expect(screen.queryByText('松开即可导入 JSON 文件')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '正在导入...' })).toBeDisabled();

    await waitFor(() => expect(showToast).toHaveBeenCalledWith('已成功导入 2 个模板', 'success'));
    expect(importAdminTemplates).toHaveBeenCalledOnce();
    expect(importAdminTemplates).toHaveBeenCalledWith([
      expect.objectContaining({ name: '模板 A', layout_id: 'classic' }),
      expect.objectContaining({ name: '模板 B', layout_id: 'classic' }),
    ]);
    expect(screen.getByRole('button', { name: '批量导入 JSON' })).toBeEnabled();
  });

  it('dismisses the drop hint on leave and rejects unsupported files', async () => {
    await renderPage();
    const target = document.body;
    const dataTransfer = { types: ['Files'], files: [new File(['text'], 'notes.txt')] };
    const heading = screen.getByRole('heading', { name: '简历模板管理' });

    fireEvent.dragEnter(target, { dataTransfer });
    fireEvent.dragEnter(heading, { dataTransfer });
    fireEvent.dragLeave(target, { dataTransfer });
    expect(screen.getByText('松开即可导入 JSON 文件')).toBeInTheDocument();
    fireEvent.dragLeave(heading, { dataTransfer });
    expect(screen.queryByText('松开即可导入 JSON 文件')).not.toBeInTheDocument();

    expect(fireEvent.drop(target, { dataTransfer })).toBe(false);
    expect(showToast).toHaveBeenCalledWith('请导入 JSON 文件', 'error');
    expect(importAdminTemplates).not.toHaveBeenCalled();
    expect(fireEvent.drop(target, { dataTransfer: { types: ['text/plain'], files: [] } })).toBe(true);
  });

  it('continues to import files from the file picker', async () => {
    const user = await renderPage();
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const openPicker = vi.spyOn(input, 'click');
    await user.click(screen.getByRole('button', { name: '批量导入 JSON' }));
    expect(openPicker).toHaveBeenCalledOnce();

    await user.upload(input, templateFile('通用模板.json'));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('已成功导入 1 个模板', 'success'));
    expect(importAdminTemplates).toHaveBeenCalledOnce();
    expect(input.value).toBe('');
  });

  it('deletes selected rows across pages after confirmation and returns from an empty last page', async () => {
    const user = await renderPage();
    const batchDelete = screen.getByRole('button', { name: '批量删除' });
    const selectPage = screen.getByRole('checkbox', { name: '全选本页' });
    expect(batchDelete).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: '选择模板 模板 1' }));
    expect(selectPage).toBePartiallyChecked();
    expect(screen.queryByRole('button', { name: '批量发布' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '前往第 2 页' }));
    const selectSecondPage = await screen.findByRole('checkbox', { name: '全选本页' });
    expect(selectSecondPage).not.toBeChecked();
    await user.click(selectSecondPage);
    expect(screen.getByRole('checkbox', { name: '选择模板 模板 11' })).toBeChecked();
    expect(screen.getByText('已选 2 个')).toBeInTheDocument();

    await user.click(batchDelete);
    const dialog = screen.getByText('批量删除简历模板').parentElement!;
    expect(within(dialog).getByText('确定删除选中的 2 个模板吗？删除后无法恢复。')).toBeInTheDocument();
    expect(batchDeleteAdminTemplates).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: '删除' }));

    expect(batchDeleteAdminTemplates).toHaveBeenCalledOnce();
    expect(batchDeleteAdminTemplates).toHaveBeenCalledWith(['template-1', 'template-11']);
    expect(await screen.findByRole('checkbox', { name: '选择模板 模板 2' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: '选择模板 模板 11' })).not.toBeInTheDocument();
    expect(batchDelete).toBeDisabled();
    expect(showToast).toHaveBeenCalledWith('已删除 2 个模板', 'success');
    expect(invalidateResumeTemplateLibraryCache).toHaveBeenCalledOnce();
  });

  it('keeps the selection after canceling or failing, then clears it when the search changes', async () => {
    const user = await renderPage();
    const batchDelete = screen.getByRole('button', { name: '批量删除' });
    const template = screen.getByRole('checkbox', { name: '选择模板 模板 1' });
    await user.click(template);
    await user.click(batchDelete);
    await user.click(screen.getByRole('button', { name: '取消' }));
    expect(batchDeleteAdminTemplates).not.toHaveBeenCalled();
    expect(template).toBeChecked();

    vi.mocked(batchDeleteAdminTemplates).mockRejectedValueOnce(new Error(''));
    await user.click(batchDelete);
    const dialog = screen.getByText('批量删除简历模板').parentElement!;
    await user.click(within(dialog).getByRole('button', { name: '删除' }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('批量删除模板失败', 'error'));
    expect(template).toBeChecked();
    expect(batchDelete).toBeEnabled();

    await user.type(screen.getByPlaceholderText('搜索模板名称或分类...'), '11');
    expect(await screen.findByRole('checkbox', { name: '选择模板 模板 11' })).not.toBeChecked();
    expect(batchDelete).toBeDisabled();
  });

  it('keeps the deletion selection if publishing all drafts fails', async () => {
    const user = await renderPage();
    const publishAll = screen.getByRole('button', { name: '一键发布全部草稿' });
    const checkbox = screen.getByRole('checkbox', { name: '选择模板 模板 1' });
    await user.click(checkbox);

    vi.mocked(publishAllAdminTemplateDrafts).mockRejectedValueOnce(new Error());
    await user.click(publishAll);
    expect(screen.getByRole('button', { name: '批量删除' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '发布全部' }));

    await waitFor(() => expect(showToast).toHaveBeenCalledWith('发布草稿失败', 'error'));
    expect(checkbox).toBeChecked();
    expect(publishAll).toBeEnabled();
  });

  it('publishes all drafts without a selection even when the current filters hide them', async () => {
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: '发布状态' }));
    await user.click(screen.getByRole('option', { name: '已发布' }));
    await user.type(screen.getByPlaceholderText('搜索模板名称或分类...'), '11');
    expect(await screen.findByText('暂无简历模板')).toBeInTheDocument();

    const publishAll = screen.getByRole('button', { name: '一键发布全部草稿' });
    await user.click(publishAll);
    const dialog = screen.getByText('发布全部草稿', { exact: true }).parentElement!;
    expect(within(dialog).getByText(/其他页面和当前筛选结果以外的草稿/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(publishAllAdminTemplateDrafts).not.toHaveBeenCalled();

    await user.click(publishAll);
    await user.click(screen.getByRole('button', { name: '发布全部' }));
    expect(publishAllAdminTemplateDrafts).toHaveBeenCalledOnce();
    expect(publishAllAdminTemplateDrafts).toHaveBeenCalledWith();
    expect(await screen.findByRole('checkbox', { name: '选择模板 模板 11' })).not.toBeChecked();
    expect(showToast).toHaveBeenCalledWith('已发布 10 个模板', 'success');
    expect(invalidateResumeTemplateLibraryCache).toHaveBeenCalledOnce();

    await user.click(publishAll);
    await user.click(screen.getByRole('button', { name: '发布全部' }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('模板库中没有待发布的草稿', 'info'));
  });
});
