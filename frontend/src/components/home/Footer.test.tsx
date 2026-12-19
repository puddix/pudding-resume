import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { defaultFooterSettings } from '../../config/siteSettings';
import Footer, { FooterContent } from './Footer';

const request = vi.fn();
beforeEach(() => {
  request.mockReset().mockResolvedValue(new Response(JSON.stringify({ footer: null })));
  vi.stubGlobal('fetch', request);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Footer', () => {
  it('keeps the original links, records and copyright until the first save', async () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);
    const root = await screen.findByRole('contentinfo');
    expect(request).toHaveBeenCalledWith(expect.stringMatching(/\/api\/footer$/), expect.anything());
    const footer = within(root);
    expect(footer.getAllByRole('heading').map(item => item.textContent)).toEqual(['探索', '社交', '信息']);
    const [explore, social, info] = footer.getAllByRole('list').map(list => within(list));
    expect(explore.getAllByRole('link').map(link => [link.textContent, link.getAttribute('href')])).toEqual([
      ['开始制作', '/resumes'],
      ['简历模板', '/templates'],
      ['偏好设置', '/settings'],
    ]);
    expect(social.getByRole('link', { name: 'puddix' }).getAttribute('href'))
      .toBe('https://github.com/puddix/pudding-resume');
    const group = social.getByText('1057051203');
    expect(group.closest('button, a')).toBeNull();
    fireEvent.click(group);
    expect(social.queryByText('使用 QQ 扫码加群')).toBeNull();
    expect(social.getByRole('link', { name: /@/ }).getAttribute('href'))
      .toBe('mailto:mikulc33@gmail.com');
    expect(info.getByText('萌ICP备20266610号')).toBeTruthy();
    expect(root.lastElementChild?.textContent).toBe('© 2026 布丁简历. All rights reserved.');
    expect(footer.queryByText('关于本站')).toBeNull();
  });

  it('uses the account name for saved GitHub labels and preserves the link', async () => {
    const footer = { ...defaultFooterSettings, github_name: 'GitHub', github_url: 'https://github.com/Dev-Team/project?tab=readme' };
    request.mockResolvedValueOnce(new Response(JSON.stringify({ footer })));
    render(<MemoryRouter><Footer /></MemoryRouter>);
    expect((await screen.findByRole('link', { name: 'Dev-Team' })).getAttribute('href')).toBe(footer.github_url);
  });

  it('reloads published changes on return and keeps cleared sections hidden', async () => {
    const footer = {
      ...defaultFooterSettings,
      explore_title: '更多', explore_links: [{ label: '文档', url: 'https://example.org/docs' }],
      github_url: '', qq_group_number: '', email: '', icp_number: '',
      police_number: '12345', police_url: 'https://example.org/record', copyright: '',
    };
    request.mockResolvedValueOnce(new Response(JSON.stringify({ footer })));
    render(<MemoryRouter><Footer /></MemoryRouter>);
    const root = await screen.findByRole('contentinfo');
    expect(within(root).getAllByRole('heading').map(el => el.textContent)).toEqual(['更多', '信息']);
    expect(screen.getByRole('link', { name: '文档' }).getAttribute('href')).toBe('https://example.org/docs');
    expect(screen.getByRole('link', { name: /12345/ }).getAttribute('href')).toBe('https://example.org/record');
    expect(root.querySelector('p')).toBeNull();
    request.mockResolvedValueOnce(new Response(JSON.stringify({ footer: { ...footer, copyright: '© Example' } })));
    fireEvent(document, new Event('visibilitychange'));
    expect(await screen.findByText('© Example')).toBeTruthy();
  });

  it('uses the bundled footer if the initial request fails', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    render(<MemoryRouter><Footer /></MemoryRouter>);
    expect(await screen.findByText(defaultFooterSettings.copyright)).toBeTruthy();
  });

  it('renders no empty columns or placeholder copyright when everything is cleared', () => {
    const settings = {
      ...defaultFooterSettings, explore_links: [], github_url: '', qq_group_number: '', email: '',
      icp_number: '', copyright: '',
    };
    render(<MemoryRouter><FooterContent settings={settings} /></MemoryRouter>);
    expect(screen.queryByRole('contentinfo')).toBeNull();
  });

  it('only infers the original group number for legacy settings, respecting explicit clears', async () => {
    const legacy = { ...defaultFooterSettings, qq_group_number: null, qq_group_url: 'https://qm.qq.com/q/uyt2KaFEjK' };
    request.mockResolvedValueOnce(new Response(JSON.stringify({ footer: legacy })));
    render(<MemoryRouter><Footer /></MemoryRouter>);
    expect(await screen.findByText('1057051203')).toBeTruthy();

    for (const footer of [
      { ...legacy, qq_group_number: '', copyright: 'Cleared' },
      { ...legacy, qq_group_url: 'https://qm.qq.com/q/other', copyright: 'Other group' },
    ]) {
      request.mockResolvedValueOnce(new Response(JSON.stringify({ footer })));
      fireEvent(document, new Event('visibilitychange'));
      await screen.findByText(footer.copyright);
      expect(screen.queryByText('1057051203')).toBeNull();
    }
  });
});
