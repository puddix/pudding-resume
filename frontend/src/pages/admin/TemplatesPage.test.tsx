import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  batchDeleteAdminTemplates, createAdminTemplate, createAdminTemplateCategory, fetchAdminTemplateCategories,
  fetchAdminTemplates, importAdminTemplates, publishAllAdminTemplateDrafts, updateAdminTemplate,
} from '../../api/admin';
import { getThemeLibraries } from '../../api/templates';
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
  createAdminTemplate: vi.fn(),
  updateAdminTemplate: vi.fn(),
  importAdminTemplates: vi.fn(),
  publishAllAdminTemplateDrafts: vi.fn(),
}));
vi.mock('../../api/templates', () => ({ getThemeLibraries: vi.fn().mockResolvedValue([]) }));
vi.mock('./TemplatePreview', () => ({
  default: ({ layout, content }: { layout: string; content: { summary?: string } }) => <p>{layout} · {content.summary}</p>,
}));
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

  it.each(['新建模板', '模板 1'])('dismisses %s on backdrop click only after confirming any unsaved changes', async (action) => {
    const user = await renderPage();
    const open = screen.getByRole('button', { name: action });
    await user.click(open);
    const clean = screen.getByRole('dialog');
    await user.click(within(clean).getByRole('button', { name: '简历预览' }));
    await user.click(clean);
    expect(clean).toBeInTheDocument();
    await user.click(clean.parentElement!);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(clean).not.toBeInTheDocument();

    await user.click(open);
    const dialog = screen.getByRole('dialog');
    const name = within(dialog).getByLabelText('模板名称') as HTMLInputElement;
    const original = name.value;
    await user.type(name, '新版');
    await user.click(dialog.parentElement!);
    const confirmation = screen.getByRole('alertdialog', { name: '放弃未保存的修改？' });
    const keep = within(confirmation).getByRole('button', { name: '继续编辑' });
    expect(keep).toHaveFocus();
    await user.click(keep);
    expect(name).toHaveValue(original + '新版');
    await user.click(dialog.parentElement!);
    await user.click(screen.getByRole('button', { name: '放弃修改' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(createAdminTemplate).not.toHaveBeenCalled();
    expect(updateAdminTemplate).not.toHaveBeenCalled();
    await user.click(open);
    expect(screen.getByLabelText('模板名称')).toHaveValue(original);
  });

  it('protects incomplete JSON on Escape, close and cancel without prompting after reverting', async () => {
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: '模板 1' }));
    const dialog = screen.getByRole('dialog');
    const drawer = within(dialog);
    await user.click(drawer.getByRole('button', { name: '简历内容' }));
    const editor = drawer.getByLabelText('简历内容 JSON');
    fireEvent.change(editor, { target: { value: '{' } });
    await user.keyboard('{Escape}');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(editor).toHaveValue('{');
    await user.click(drawer.getByRole('button', { name: '关闭' }));
    await user.click(screen.getByRole('alertdialog').parentElement!);
    expect(editor).toHaveValue('{');
    await user.click(drawer.getByRole('button', { name: '取消' }));
    await user.click(screen.getByRole('button', { name: '继续编辑' }));
    fireEvent.change(editor, { target: { value: '{}' } });
    await user.click(dialog.parentElement!);
    expect(dialog).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('checks category changes and a pending category name, ignoring the order of selections', async () => {
    const categories = ['通用', '校招'];
    vi.mocked(fetchAdminTemplateCategories).mockResolvedValueOnce(categories.map(name => ({
      name, id: name, slug: '', status: 'enabled', sort_order: 0, created_at: '', updated_at: '',
    })));
    vi.mocked(fetchAdminTemplates).mockResolvedValueOnce({
      templates: [{ ...fixtures[0], category_ids: categories, categories }], page: 1, size: 10, total: 1,
    });
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: '模板 1' }));
    const dialog = screen.getByRole('dialog');
    const drawer = within(dialog);
    const category = drawer.getByRole('button', { name: '通用' });
    await user.click(category);
    await user.click(dialog.parentElement!);
    await user.click(screen.getByRole('button', { name: '继续编辑' }));
    await user.click(category);
    const name = drawer.getByLabelText('分类名称');
    await user.type(name, '设计');
    await user.click(dialog.parentElement!);
    await user.click(screen.getByRole('button', { name: '继续编辑' }));
    await user.clear(name);
    await user.click(dialog.parentElement!);
    expect(dialog).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('keeps the selection when changing page size and restores hidden columns', async () => {
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: '前往第 2 页' }));
    await user.click(await screen.findByRole('checkbox', { name: '选择模板 模板 11' }));
    await user.click(screen.getByRole('button', { name: '每页 10' }));
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('10');
    await user.click(screen.getByRole('option', { name: '20' }));
    expect(await screen.findByRole('checkbox', { name: '选择模板 模板 1' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: '选择模板 模板 11' })).toBeChecked();
    expect(fetchAdminTemplates).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, size: 20 }));
    await user.click(screen.getByRole('button', { name: '清空选择' }));
    expect(screen.getByRole('button', { name: '批量删除' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: '列设置' }));
    await user.click(screen.getByRole('checkbox', { name: '更新时间' }));
    expect(screen.queryByRole('columnheader', { name: '更新时间' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '恢复默认列' }));
    expect(screen.getByRole('columnheader', { name: '更新时间' })).toBeInTheDocument();
  });

  it('keeps edits across panels and saves only valid JSON with the selected theme, categories and status', async () => {
    vi.mocked(getThemeLibraries).mockResolvedValueOnce([
      { id: 'classic', layoutId: 'skyveil', name: '蓝色横条', categories: [] },
      { id: 'second', layoutId: 'minimal', name: '现代极简', categories: [] },
    ]);
    vi.mocked(fetchAdminTemplateCategories).mockResolvedValueOnce(['通用', '校招'].map(name => ({
      name, id: name, slug: '', status: 'enabled', sort_order: 0, created_at: '', updated_at: '',
    })));
    vi.mocked(updateAdminTemplate).mockResolvedValueOnce({ template: fixtures[0] });
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: '模板 1' }));
    const drawer = within(screen.getByRole('dialog', { name: '编辑简历模板' }));
    const theme = drawer.getByRole('button', { name: '默认主题' });
    await user.click(theme);
    expect(drawer.getByRole('option', { selected: true })).toHaveTextContent('蓝色横条');
    await user.keyboard('{Escape}');
    expect(theme).toHaveFocus();
    expect(drawer.queryByRole('listbox')).not.toBeInTheDocument();
    await user.click(theme);
    await user.keyboard('{ArrowDown}{Enter}');
    await user.click(drawer.getByRole('button', { name: '通用' }));
    await user.click(drawer.getByRole('button', { name: '校招' }));
    await user.click(drawer.getByRole('button', { name: '发布状态' }));
    await user.click(drawer.getByRole('option', { name: '草稿' }));
    expect(drawer.getByText('保存为草稿')).toBeInTheDocument();
    await user.click(drawer.getByRole('button', { name: '简历内容' }));
    const editor = drawer.getByRole('textbox', { name: '简历内容 JSON' });
    const save = drawer.getByRole('button', { name: '保存' });
    for (const value of ['{', '[]', 'null']) {
      fireEvent.change(editor, { target: { value } });
      expect(save).toBeDisabled();
      expect(editor).toHaveAttribute('aria-invalid', 'true');
    }
    const content = { summary: '测试内容' };
    fireEvent.change(editor, { target: { value: JSON.stringify(content) } });
    await user.click(drawer.getByRole('button', { name: '格式化' }));
    expect(editor).toHaveValue(JSON.stringify(content, null, 2));
    await user.click(drawer.getByRole('button', { name: '简历预览' }));
    expect(await drawer.findByText('minimal · 测试内容')).toBeInTheDocument();
    await user.click(drawer.getByRole('button', { name: '基本设置' }));
    expect(drawer.getByRole('button', { name: '默认主题' })).toHaveTextContent('现代极简');
    await user.click(save);
    expect(updateAdminTemplate).toHaveBeenCalledWith('template-1', {
      name: '模板 1', layout_id: 'minimal', category_ids: ['通用', '校招'], status: 'draft', sort_order: 0, content,
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(invalidateResumeTemplateLibraryCache).toHaveBeenCalledOnce();
  });

  it('opens the content editor from an empty preview and selects a newly created category', async () => {
    vi.mocked(getThemeLibraries).mockResolvedValueOnce([{ id: 'classic', layoutId: 'skyveil', name: '蓝色横条', categories: [] }]);
    vi.mocked(createAdminTemplateCategory).mockResolvedValueOnce({ category: {
      name: '设计', id: 'design', slug: 'design', status: 'enabled', sort_order: 0, created_at: '', updated_at: '',
    } });
    vi.mocked(createAdminTemplate).mockResolvedValueOnce({ template: fixtures[0] });
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: '新建模板' }));
    const drawer = within(screen.getByRole('dialog', { name: '新建简历模板' }));
    expect(drawer.getByText('保存后发布')).toBeInTheDocument();
    await user.type(drawer.getByLabelText('模板名称'), '设计师');
    await user.type(drawer.getByLabelText('分类名称'), '设计{Enter}');
    expect(await drawer.findByRole('button', { name: '设计', pressed: true })).toBeInTheDocument();
    await user.click(drawer.getByRole('button', { name: '简历预览' }));
    await user.click(drawer.getByRole('button', { name: '填写简历内容' }));
    const editor = drawer.getByRole('textbox', { name: '简历内容 JSON' });
    const content = { summary: '设计作品' };
    fireEvent.change(editor, { target: { value: JSON.stringify(content) } });
    await user.click(drawer.getByRole('button', { name: '保存' }));
    expect(createAdminTemplate).toHaveBeenCalledWith(expect.objectContaining({
      name: '设计师', category_ids: ['design'], layout_id: 'skyveil', content,
    }));
  });

  it('restores the original theme after a retry without replacing edits', async () => {
    vi.mocked(getThemeLibraries).mockRejectedValueOnce(new Error()).mockResolvedValueOnce([
      { id: 'other', layoutId: 'minimal', name: '现代极简', categories: [] },
      { id: 'classic', layoutId: 'skyveil', name: '蓝色横条', categories: [] },
    ]);
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: '模板 1' }));
    const drawer = within(screen.getByRole('dialog'));
    await user.type(drawer.getByLabelText('模板名称'), ' 校招');
    await user.click(drawer.getByRole('button', { name: '重新加载主题列表' }));
    expect(await drawer.findByRole('button', { name: '默认主题' })).toHaveTextContent('蓝色横条');
    expect(drawer.getByLabelText('模板名称')).toHaveValue('模板 1 校招');
    fireEvent.change(drawer.getByLabelText('模板名称'), { target: { value: '模板 1' } });
    await user.click(drawer.getByRole('button', { name: '取消' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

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
