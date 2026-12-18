import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { ToastProvider } from '../../components/common/Toast';
import { defaultFooterSettings } from '../../config/siteSettings';
import FooterPage from './FooterPage';

const request = vi.fn();
beforeEach(() => {
  request.mockReset();
  vi.stubGlobal('fetch', request);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderPage() {
  request.mockResolvedValueOnce(new Response(JSON.stringify({ footer: defaultFooterSettings })));
  render(<MemoryRouter><ToastProvider><FooterPage /></ToastProvider></MemoryRouter>);
  return userEvent.setup();
}

describe('FooterPage', () => {
  it('previews changes across sections and saves one complete footer', async () => {
    const user = renderPage();
    const save = await screen.findByRole('button', { name: '保存更改' });
    expect(save).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '删除链接 1' }));
    await user.click(screen.getByRole('button', { name: '添加链接' }));
    await user.type(screen.getByLabelText('链接 3 名称'), '关于');
    await user.type(screen.getByLabelText('链接 3 地址'), '/about');
    expect(screen.getByRole('link', { name: '关于' })).toHaveAttribute('href', '/about');

    await user.click(screen.getByRole('button', { name: '社交与联系' }));
    await user.clear(screen.getByLabelText('联系邮箱'));
    expect(screen.queryByRole('link', { name: /@/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: '备案与版权' }));
    fireEvent.change(screen.getByLabelText('版权信息'), { target: { value: '© 示例' } });
    expect(screen.getByText('© 示例')).toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(1);

    const footer = {
      ...defaultFooterSettings, email: '', copyright: '© 示例',
      explore_links: [...defaultFooterSettings.explore_links.slice(1), { label: '关于', url: '/about' }],
    };
    request.mockResolvedValueOnce(new Response(JSON.stringify({ footer })));
    await user.click(save);
    expect(await screen.findByText('首页页脚已更新')).toBeInTheDocument();
    expect(request).toHaveBeenLastCalledWith(expect.stringMatching(/\/api\/admin\/footer$/), expect.objectContaining({
      method: 'PUT', body: JSON.stringify(footer),
    }));
    expect(save).toBeDisabled();
  });

  it('rejects invalid links across sections and discards changes without writing', async () => {
    const user = renderPage();
    const url = await screen.findByLabelText('链接 1 地址');
    fireEvent.change(url, { target: { value: '//other.example' } });
    await user.click(screen.getByRole('button', { name: '社交与联系' }));
    await user.click(screen.getByRole('button', { name: '保存更改' }));
    expect(screen.getByRole('alert')).toHaveTextContent('站内路径');
    expect(screen.getByLabelText('链接 1 地址')).toHaveValue('//other.example');
    await user.click(screen.getByRole('button', { name: '撤销修改' }));
    expect(screen.getByLabelText('链接 1 地址')).toHaveValue('/resumes');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('validates the contact email and social URLs before submission', async () => {
    const user = renderPage();
    await user.click(await screen.findByRole('button', { name: '社交与联系' }));
    const save = screen.getByRole('button', { name: '保存更改' });
    const email = screen.getByLabelText('联系邮箱');
    fireEvent.change(email, { target: { value: 'foo@localhost' } });
    await user.click(save);
    expect(screen.getByText('请输入有效的联系邮箱。')).toBeInTheDocument();
    await user.clear(email);
    fireEvent.change(screen.getByLabelText('GitHub 链接'), { target: { value: 'javascript:alert(1)' } });
    expect(screen.queryByRole('link', { name: 'GitHub' })).toBeNull();
    await user.click(save);
    expect(screen.getByText(/请为「GitHub 链接」/)).toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('blocks edits until a successful load and keeps the draft when saving fails', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    const user = renderPage();
    const retry = await screen.findByRole('button', { name: '重试' });
    expect(screen.queryByRole('button', { name: '保存更改' })).toBeNull();
    await user.click(retry);
    const title = await screen.findByLabelText('探索栏目标题');
    await user.type(title, '导航');
    request.mockResolvedValueOnce(new Response(JSON.stringify({ message: '保存失败' }), { status: 500 }));
    await user.click(screen.getByRole('button', { name: '保存更改' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('保存失败');
    expect(title).toHaveValue('导航');
    expect(screen.getByRole('button', { name: '保存更改' })).toBeEnabled();
  });
});
