import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    expect(social.getByRole('link', { name: 'GitHub' }).getAttribute('href'))
      .toBe('https://github.com/puddix/pudding-resume');
    expect(social.getByRole('button', { name: 'QQ群' })).toBeTruthy();
    expect(social.getByRole('link', { name: /@/ }).getAttribute('href'))
      .toBe('mailto:mikulc33@gmail.com');
    expect(info.getByText('萌ICP备20266610号')).toBeTruthy();
    expect(root.lastElementChild?.textContent).toBe('© 2026 布丁简历. All rights reserved.');
    expect(footer.queryByText('关于本站')).toBeNull();
  });

  it('reloads published changes on return and keeps cleared sections hidden', async () => {
    const footer = {
      ...defaultFooterSettings,
      explore_title: '更多', explore_links: [{ label: '文档', url: 'https://example.org/docs' }],
      github_url: '', qq_group_url: '', email: '', icp_number: '',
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
      ...defaultFooterSettings, explore_links: [], github_url: '', qq_group_url: '', email: '',
      icp_number: '', copyright: '',
    };
    render(<MemoryRouter><FooterContent settings={settings} /></MemoryRouter>);
    expect(screen.queryByRole('contentinfo')).toBeNull();
  });

  it('opens the QQ group code on click and ignores hover', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );

    const footer = within(await screen.findByRole('contentinfo'));
    const qqButton = footer.getByRole('button', { name: 'QQ群' });
    expect(footer.queryByRole('link', { name: /qq/i })).toBeNull();
    expect(qqButton.getAttribute('aria-expanded')).toBe('false');

    await user.hover(qqButton);
    expect(qqButton.getAttribute('aria-expanded')).toBe('false');
    expect(footer.queryByText('使用 QQ 扫码加群')).toBeNull();

    await user.click(qqButton);
    expect(qqButton.getAttribute('aria-expanded')).toBe('true');
    const hint = footer.getByText('使用 QQ 扫码加群');
    const popover = document.getElementById(qqButton.getAttribute('aria-controls') ?? '');
    expect(popover?.contains(hint)).toBe(true);
    expect(popover?.querySelector('svg path')).toBeTruthy();

    await user.unhover(qqButton);
    expect(qqButton.getAttribute('aria-expanded')).toBe('true');
    await user.click(hint);
    expect(qqButton.getAttribute('aria-expanded')).toBe('true');

    await user.click(qqButton);
    expect(qqButton.getAttribute('aria-expanded')).toBe('false');

    await user.keyboard('{Enter}');
    expect(qqButton.getAttribute('aria-expanded')).toBe('true');
    await user.keyboard('{Escape}');
    expect(qqButton.getAttribute('aria-expanded')).toBe('false');

    await user.click(qqButton);
    await user.click(footer.getByText('社交'));
    expect(qqButton.getAttribute('aria-expanded')).toBe('false');
    expect(footer.queryByText('使用 QQ 扫码加群')).toBeNull();

    await user.pointer({ keys: '[TouchA]', target: qqButton });
    expect(qqButton.getAttribute('aria-expanded')).toBe('true');
    await user.pointer({ keys: '[TouchA]', target: qqButton });
    expect(qqButton.getAttribute('aria-expanded')).toBe('false');
  });
});
