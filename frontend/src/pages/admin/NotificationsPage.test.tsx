import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { ConfirmProvider } from '../../components/common/ConfirmModal';
import { ToastProvider } from '../../components/common/Toast';
import { createAdminNotification, fetchAdminNotifications, updateAdminNotification } from '../../api/admin';
import type { SiteNotification } from '../../types/notification';
import NotificationsPage from './NotificationsPage';

vi.mock('../../utils/modalScrollLock', () => ({ lockModalScroll: () => () => undefined }));
vi.mock('../../api/admin', () => ({
  fetchAdminNotifications: vi.fn(),
  createAdminNotification: vi.fn(),
  updateAdminNotification: vi.fn(),
}));

const item: SiteNotification = {
  id: '1', category: 'update', status: 'published', title: '新增模板', content: '更新了校招专区',
  created_at: '2024-03-05T01:15:00Z', updated_at: '2024-03-05T01:15:00Z',
  published_at: '2024-03-05T01:16:38Z',
};

beforeEach(() => {
  vi.mocked(fetchAdminNotifications).mockResolvedValue([
    item,
    { ...item, id: '2', title: '维护预告', category: 'maintenance', published_at: '2099-12-10T00:00:00Z' },
    { ...item, id: '3', title: '报名提醒', expires_at: '2024-04-05T00:00:00Z' },
  ]);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderPage() {
  render(<ToastProvider><ConfirmProvider><NotificationsPage /></ConfirmProvider></ToastProvider>);
  return userEvent.setup();
}

describe('NotificationsPage', () => {
  it('filters by visibility and content without counting scheduled or expired notices as published', async () => {
    const user = renderPage();
    expect(await screen.findByText('1 条已发布')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '全部状态' }));
    await user.click(screen.getByRole('option', { name: '定时发布' }));
    expect(screen.getByText('维护预告')).toBeInTheDocument();
    expect(screen.queryByText('报名提醒')).toBeNull();
    const search = screen.getByRole('textbox', { name: '搜索通知标题或内容' });
    await user.type(search, '校招');
    expect(screen.getByText('维护预告')).toBeInTheDocument();
    await user.type(search, 'abc');
    expect(screen.getByText('没有符合条件的通知')).toBeInTheDocument();
  });

  it('preserves edits through preview and requires confirmation on backdrop dismissal', async () => {
    const user = renderPage();
    await user.click(await screen.findByRole('button', { name: item.title }));
    const drawer = within(screen.getByRole('dialog'));
    await user.type(drawer.getByRole('textbox', { name: '通知标题' }), '！');
    await user.click(drawer.getByRole('button', { name: '通知预览' }));
    expect(drawer.getByText(item.content)).toBeInTheDocument();
    await user.click(document.querySelector('.admin-drawer-backdrop')!);
    await user.click(screen.getByRole('button', { name: '继续编辑' }));
    await user.click(drawer.getByRole('button', { name: '编辑内容' }));
    expect(drawer.getByRole('textbox', { name: '通知标题' })).toHaveValue(item.title + '！');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: '放弃修改' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(updateAdminNotification).not.toHaveBeenCalled();
  });

  it('keeps the precise publication timestamp when editing text', async () => {
    const user = renderPage();
    vi.mocked(updateAdminNotification).mockResolvedValue({ notification: item });
    await user.click(await screen.findByRole('button', { name: item.title }));
    const drawer = within(screen.getByRole('dialog'));
    await user.type(drawer.getByRole('textbox', { name: '通知内容' }), '！');
    await user.click(drawer.getByRole('button', { name: '保存' }));
    expect(updateAdminNotification).toHaveBeenCalledWith(item.id, expect.objectContaining({
      content: item.content + '！', published_at: new Date(item.published_at!).toISOString(),
    }));
  });

  it('confirms leap day and time from the calendar and dismisses each popup separately', async () => {
    const user = renderPage();
    await user.click(await screen.findByRole('button', { name: item.title }));
    const start = screen.getByLabelText('发布时间');
    fireEvent.change(start, { target: { value: '2027-12-31 09:30' } });
    await user.click(start);
    const picker = within(screen.getByRole('dialog', { name: '发布时间' }));
    await user.click(picker.getByRole('button', { name: '下个月' }));
    await user.click(picker.getByRole('button', { name: '2028年1月' }));
    await user.click(picker.getByRole('button', { name: '2月' }));
    await user.click(picker.getByRole('button', { name: '2028年2月29日' }));
    await user.click(picker.getByRole('button', { name: '小时' }));
    await user.click(picker.getByRole('option', { name: '23' }));
    await user.click(picker.getByRole('button', { name: '分钟' }));
    await user.keyboard('{End}{Enter}');
    expect(start).toHaveValue('2027-12-31 09:30');
    await user.click(picker.getByRole('button', { name: '确定' }));
    expect(start).toHaveValue('2028-02-29 23:59');
    await user.click(start);
    await user.click(pickerButton('下个月'));
    await user.click(pickerButton('分钟'));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.getByRole('dialog', { name: '发布时间' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(start).toHaveValue('2028-02-29 23:59');
    await user.click(screen.getByRole('button', { name: '选择发布时间' }));
    await user.click(pickerButton('清除'));
    expect(start).toHaveValue('');
    function pickerButton(name: string) {
      return within(screen.getByRole('dialog', { name: '发布时间' })).getByRole('button', { name });
    }
  });

  it('rejects impossible typed dates and still allows preview', async () => {
    const user = renderPage();
    await user.click(await screen.findByRole('button', { name: item.title }));
    const drawer = within(screen.getByRole('dialog'));
    const input = drawer.getByLabelText('发布时间');
    fireEvent.change(input, { target: { value: '2027-02-29 09:30' } });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await user.click(drawer.getByRole('button', { name: '通知预览' }));
    expect(drawer.getByText(item.content)).toBeInTheDocument();
    await user.click(drawer.getByRole('button', { name: '保存' }));
    expect(drawer.getByRole('alert')).toHaveTextContent('有效的本地日期');
    expect(updateAdminNotification).not.toHaveBeenCalled();
  });

  it('checks the schedule and saves the local publish time as UTC', async () => {
    const user = renderPage();
    vi.mocked(createAdminNotification).mockResolvedValue({ notification: item });
    await user.click(await screen.findByRole('button', { name: '新建通知' }));
    const drawer = within(screen.getByRole('dialog'));
    await user.type(drawer.getByRole('textbox', { name: '通知标题' }), ' 维护预告 ');
    await user.type(drawer.getByRole('textbox', { name: '通知内容' }), ' 敬请留意 ');
    await user.click(drawer.getByRole('button', { name: '发布状态' }));
    await user.click(drawer.getByRole('option', { name: '已发布' }));
    const published = '2099-01-01T12:30';
    fireEvent.change(drawer.getByLabelText('发布时间'), { target: { value: published } });
    const expiry = drawer.getByLabelText('过期时间（可选）');
    fireEvent.change(expiry, { target: { value: published } });
    await user.click(drawer.getByRole('button', { name: '保存' }));
    expect(expiry).toHaveAttribute('aria-invalid', 'true');
    expect(createAdminNotification).not.toHaveBeenCalled();
    fireEvent.change(expiry, { target: { value: '' } });
    await user.click(drawer.getByRole('button', { name: '保存' }));
    expect(createAdminNotification).toHaveBeenCalledWith({
      title: '维护预告', content: '敬请留意', category: 'notice', status: 'published',
      published_at: new Date(published).toISOString(), expires_at: null,
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
