import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../utils/i18n';
import { beian, socialLinks } from '../../config/siteSettings';
import Footer from './Footer';

afterEach(cleanup);

describe('Footer', () => {
  it('groups exploration, social contacts and site records above the copyright', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);
    const root = screen.getByRole('contentinfo');
    const footer = within(root);
    expect(footer.getAllByRole('heading').map(item => item.textContent)).toEqual(['探索', '社交', '信息']);
    const [explore, social, info] = footer.getAllByRole('list').map(list => within(list));
    expect(explore.getAllByRole('link').map(link => [link.textContent, link.getAttribute('href')])).toEqual([
      ['开始制作', '/resumes'],
      ['简历模板', '/templates'],
      ['偏好设置', '/settings'],
    ]);
    expect(social.getByRole('link', { name: 'GitHub' }).getAttribute('href'))
      .toBe(socialLinks.find(link => link.platform === 'github')?.url);
    expect(social.getByRole('button', { name: 'QQ群' })).toBeTruthy();
    expect(social.getByRole('link', { name: /@/ }).getAttribute('href'))
      .toBe(socialLinks.find(link => link.platform === 'email')?.url);
    expect(info.getByText(beian.icp_number)).toBeTruthy();
    expect(root.lastElementChild?.textContent).toBe(beian.copyright);
    expect(footer.queryByText('关于本站')).toBeNull();
  });

  it('previews the QQ group code on hover and pins it on click', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );

    const footer = within(screen.getByRole('contentinfo'));
    const qqButton = footer.getByRole('button', { name: 'QQ群' });
    expect(footer.queryByRole('link', { name: /qq/i })).toBeNull();
    expect(qqButton.getAttribute('aria-expanded')).toBe('false');

    await user.hover(qqButton);
    expect(qqButton.getAttribute('aria-expanded')).toBe('true');
    const hint = footer.getByText('使用 QQ 扫码加群');
    const popover = document.getElementById(qqButton.getAttribute('aria-controls') ?? '');
    expect(popover?.contains(hint)).toBe(true);
    expect(popover?.querySelector('svg path')).toBeTruthy();

    const moveToPopover = new MouseEvent('pointerout', { bubbles: true, relatedTarget: hint });
    fireEvent(qqButton, Object.assign(moveToPopover, { pointerType: 'mouse' }));
    expect(qqButton.getAttribute('aria-expanded')).toBe('true');
    await user.unhover(qqButton);
    expect(qqButton.getAttribute('aria-expanded')).toBe('false');

    await user.click(qqButton);
    await user.unhover(qqButton);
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
