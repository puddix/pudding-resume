import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { ConfirmProvider } from '../../components/common/ConfirmModal';
import { ToastProvider } from '../../components/common/Toast';
import type { AdminUserItem } from '../../types/admin';
import UsersPage from './UsersPage';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ isLoggedIn: true, role: 'admin' }),
}));

const active: AdminUserItem = {
  id: 'a', username: 'Alex', email: 'alex@example.com', avatar: '', status: 'active', role: 'admin',
  created_at: '2026-12-12 10:12', last_login_at: '', deleted_at: '', resume_count: 3,
  max_resumes: 10, export_count: 20, daily_limit_tokens: 0, monthly_limit_tokens: 0,
};
const deleted = {
  ...active, id: 'b', username: 'Ben', email: 'ben@example.com', role: 'user',
  status: 'deleted', deleted_at: '2026-12-14 12:23',
};
const request = vi.fn();
const result = (users = [active, deleted], total = 42) =>
  new Response(JSON.stringify({ users, total, page: 1, size: 20 }));

beforeEach(() => {
  request.mockReset().mockImplementation(async () => result());
  vi.stubGlobal('fetch', request);
  vi.stubGlobal('CSS', { ...CSS, supports: () => false });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderPage() {
  render(<ToastProvider><ConfirmProvider><UsersPage /></ConfirmProvider></ToastProvider>);
  return userEvent.setup();
}

function lastQuery() {
  const url = new URL(request.mock.lastCall![0], 'https://example.com');
  expect(url.pathname).toBe('/api/admin/users');
  return Object.fromEntries(url.searchParams);
}

describe('UsersPage', () => {
  it('shows only calendar dates for registration and last login, including a missing login', async () => {
    request.mockResolvedValueOnce(result([{ ...active, last_login_at: '2026-12-13 23:59' }, deleted], 2));
    renderPage();
    const table = await screen.findByRole('table');
    expect(within(table).getAllByText('2026-12-12')).toHaveLength(2);
    expect(within(table).getByText('2026-12-13')).toHaveAttribute('datetime', '2026-12-13');
    expect(table).not.toHaveTextContent(/\d{2}:\d{2}/);
    expect(table).toHaveTextContent('未登录过');
  });

  it('returns to page one when filtering, changing page size or sorting', async () => {
    const user = renderPage();
    await user.click(await screen.findByRole('button', { name: '下页' }));
    expect(lastQuery()).toMatchObject({ page: '2', size: '10' });
    await user.click(screen.getByRole('button', { name: '全部状态' }));
    await user.click(screen.getByRole('option', { name: '正常' }));
    expect(lastQuery()).toMatchObject({ page: '1', status: 'active' });
    await user.click(screen.getByRole('button', { name: '全部角色' }));
    await user.click(screen.getByRole('option', { name: '管理员' }));
    await user.click(screen.getByRole('button', { name: '下页' }));
    await user.click(screen.getByRole('button', { name: '用户' }));
    expect(lastQuery()).toMatchObject({ page: '1', sort: 'username', direction: 'asc', role: 'admin', status: 'active' });
    await user.click(screen.getByRole('button', { name: '用户' }));
    expect(lastQuery().direction).toBe('desc');
    await user.click(screen.getByRole('button', { name: '下页' }));
    const pageSize = screen.getByRole('button', { name: '每页 10' });
    await user.click(pageSize);
    const sizes = within(screen.getByRole('listbox', { name: '每页' }));
    expect(sizes.getAllByRole('option').map(option => option.textContent)).toEqual(['10', '20', '50', '100']);
    expect(sizes.getByRole('option', { selected: true })).toHaveTextContent('10');
    await user.click(sizes.getByRole('option', { name: '20' }));
    expect(pageSize).toHaveAccessibleName('每页 20');
    expect(pageSize).toHaveAttribute('aria-expanded', 'false');
    expect(lastQuery()).toMatchObject({ page: '1', size: '20', role: 'admin', status: 'active' });
    expect(screen.getByText('显示 1–20，共 42 条')).toBeInTheDocument();
  });

  it('keeps filters single-select and supports keyboard selection, dismissal and reset', async () => {
    const user = renderPage();
    await screen.findByRole('table');
    const status = screen.getByRole('button', { name: '全部状态' });
    const selectedStatus = () => within(screen.getByRole('listbox', { name: '状态' })).getByRole('option', { selected: true });
    status.focus();
    await user.keyboard('{ArrowDown}');
    expect(selectedStatus()).toHaveFocus();
    await user.keyboard('{End}{Enter}');
    expect(status).toHaveTextContent('已停用');
    expect(status).toHaveFocus();
    expect(lastQuery().status).toBe('deleted');

    await user.click(status);
    expect(selectedStatus()).toHaveTextContent('已停用');
    await user.click(screen.getByRole('button', { name: '全部角色' }));
    expect(screen.getByRole('listbox')).toHaveAccessibleName('角色');
    await user.keyboard('{ArrowDown}{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(request).toHaveBeenCalledTimes(2);

    await user.click(status);
    await user.click(screen.getByRole('option', { name: '全部状态' }));
    expect(lastQuery()).not.toHaveProperty('status');
    expect(status).toHaveAttribute('aria-expanded', 'false');
  });

  it('retries failed loads and resets a search with no matches', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    const user = renderPage();
    await user.click(await screen.findByRole('button', { name: '重新加载' }));
    await screen.findByText(active.email);
    request.mockResolvedValueOnce(result([], 0));
    const search = screen.getByRole('textbox', { name: '搜索用户名或邮箱' });
    fireEvent.change(search, { target: { value: '  nobody  ' } });
    const clear = await screen.findByRole('button', { name: '清除筛选' });
    expect(lastQuery().search).toBe('nobody');
    await user.click(clear);
    expect(await screen.findByText(active.email)).toBeInTheDocument();
    expect(search).toHaveValue('');
    expect(lastQuery()).not.toHaveProperty('search');
  });

  it('changes column visibility without querying again and restores keyboard focus', async () => {
    const user = renderPage();
    await screen.findByText(active.email);
    const columns = screen.getByRole('button', { name: '列设置' });
    await user.click(columns);
    await user.click(screen.getByText('邮箱'));
    expect(screen.queryByText(active.email)).toBeNull();
    await user.keyboard('{Escape}');
    expect(columns).toHaveFocus();
    await user.click(columns);
    await user.click(screen.getByRole('button', { name: '恢复默认列' }));
    expect(screen.getByText(active.email)).toBeInTheDocument();
    expect(columns).toHaveFocus();
    expect(columns).toHaveAttribute('aria-expanded', 'false');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('keeps management actions tied to the selected account and allows cancellation without writes', async () => {
    const user = renderPage();
    const table = within(await screen.findByRole('table'));
    const cancel = () => user.click(screen.getByRole('button', { name: '取消' }));
    await user.click(table.getByRole('button', { name: '配额' }));
    const quota = within(screen.getByRole('dialog', { name: '修改配额' }));
    expect(quota.getByText('Alex')).toHaveClass('bg-indigo-50');
    expect(quota.getByLabelText('最大简历数')).toHaveValue(10);
    expect(quota.getAllByRole('spinbutton')).toHaveLength(5);
    expect(quota.getByRole('button', { name: '发放布丁' })).toBeDisabled();
    await user.type(quota.getByRole('spinbutton', { name: '发放布丁' }), '12');
    expect(quota.getByRole('button', { name: '发放布丁' })).toBeEnabled();
    await user.click(quota.getByRole('button', { name: '关闭' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(table.getByRole('button', { name: '配额' }));
    await cancel();
    const more = table.getByRole('button', { name: '管理 Alex 的更多操作' });
    await user.click(more);
    await user.click(table.getByRole('button', { name: '重置密码' }));
    expect(within(screen.getByRole('dialog', { name: '重置密码' })).getByText('Alex')).toBeInTheDocument();
    await cancel();
    await user.click(more);
    await user.click(table.getByRole('button', { name: '停用' }));
    expect(screen.getByText(/确定停用用户「Alex」/)).toBeInTheDocument();
    await cancel();
    await user.click(table.getByRole('button', { name: '恢复' }));
    expect(screen.getByText(/确定恢复用户「Ben」/)).toBeInTheDocument();
    await cancel();
    await user.click(table.getByRole('button', { name: '管理 Ben 的更多操作' }));
    expect(table.queryByRole('button', { name: '重置密码' })).toBeNull();
    await user.click(table.getByRole('button', { name: '永久删除' }));
    expect(screen.getByText(/确定永久删除用户「Ben」/)).toBeInTheDocument();
    await cancel();
    expect(request).toHaveBeenCalledTimes(1);
  });
});
