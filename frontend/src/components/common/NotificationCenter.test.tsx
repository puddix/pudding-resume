import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';

const authState = vi.hoisted(() => ({ isLoggedIn: false }));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => authState,
}));

vi.mock('../../api/notifications', () => ({
  fetchPublishedNotifications: vi.fn().mockResolvedValue([]),
  markNotificationsRead: vi.fn((ids: string[]) => Promise.resolve(ids)),
}));

import { fetchPublishedNotifications, markNotificationsRead } from '../../api/notifications';
import type { SiteNotification } from '../../types/notification';
import { NotificationCenter } from './NotificationCenter';

const notification: SiteNotification = {
  id: '11111111-1111-4111-8111-111111111111',
  title: '系统通知',
  content: '通知正文',
  category: 'notice',
  status: 'published',
  published_at: '2026-08-29T08:00:00Z',
  created_at: '2026-08-29T08:00:00Z',
  updated_at: '2026-08-29T08:00:00Z',
};

describe('NotificationCenter', () => {
  // jsdom lacks the modal methods and the scrollbar-gutter feature check.
  beforeAll(() => {
    vi.stubGlobal('CSS', { ...globalThis.CSS, supports: () => true });
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  });

  beforeEach(() => {
    authState.isLoggedIn = false;
    localStorage.clear();
    vi.mocked(fetchPublishedNotifications).mockResolvedValue([]);
    vi.mocked(markNotificationsRead).mockImplementation((ids) => Promise.resolve(ids));
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('opens immediately while loading and unlocks scrolling when dismissed', () => {
    vi.mocked(fetchPublishedNotifications).mockImplementation(() => new Promise(() => {}));
    render(<NotificationCenter />);
    const trigger = screen.getByRole('button', { name: '公告' });

    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: '公告' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByText('暂无公告')).toBeVisible();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(document.body.style.overflow).toBe('');

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('dialog'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows unread notifications as a dot without a number', async () => {
    vi.mocked(fetchPublishedNotifications).mockResolvedValue([notification]);
    render(<NotificationCenter />);

    const trigger = screen.getByRole('button', { name: '公告' });
    await waitFor(() => {
      expect(trigger.querySelector('span')).not.toBeNull();
    });
    expect(trigger.querySelector('span')?.textContent).toBe('');
  });

  it('uses the server read state for a logged-in user', async () => {
    authState.isLoggedIn = true;
    vi.mocked(fetchPublishedNotifications).mockResolvedValue([{ ...notification, is_read: true }]);
    render(<NotificationCenter />);

    fireEvent.click(screen.getByRole('button', { name: '公告' }));

    const summary = await screen.findByRole('button', { name: /系统通知.*已读/ });
    expect(screen.queryByText('全部标为已读')).not.toBeInTheDocument();
    fireEvent.click(summary);
    expect(screen.getByText(notification.content)).toBeVisible();
    expect(markNotificationsRead).not.toHaveBeenCalled();
  });

  it('merges locally read notifications into the server after login', async () => {
    authState.isLoggedIn = true;
    localStorage.setItem('pudding:read-notifications', JSON.stringify([notification.id]));
    vi.mocked(fetchPublishedNotifications).mockResolvedValue([{ ...notification, is_read: false }]);

    render(<NotificationCenter />);

    await waitFor(() => {
      expect(markNotificationsRead).toHaveBeenCalledWith([notification.id]);
    });
    await waitFor(() => {
      expect(localStorage.getItem('pudding:read-notifications')).toBe('[]');
    });
  });

  it('marks an announcement as read only once, on first expansion', async () => {
    authState.isLoggedIn = true;
    vi.mocked(fetchPublishedNotifications).mockResolvedValue([notification]);
    render(<NotificationCenter />);
    fireEvent.click(screen.getByRole('button', { name: '公告' }));

    const summary = await screen.findByRole('button', { name: /系统通知.*未读/ });
    const body = screen.getByText(notification.content);
    expect(summary).toHaveAttribute('aria-expanded', 'false');
    expect(summary).toHaveAttribute('aria-controls', body.id);
    expect(body).not.toBeVisible();
    expect(screen.getByText('1 条未读')).toBeVisible();
    expect(markNotificationsRead).not.toHaveBeenCalled();

    fireEvent.click(summary);
    expect(summary).toHaveAttribute('aria-expanded', 'true');
    expect(body).toBeVisible();
    expect(screen.getByText('已读')).toBeVisible();
    expect(screen.queryByText('1 条未读')).not.toBeInTheDocument();
    expect(markNotificationsRead).toHaveBeenCalledWith([notification.id]);

    fireEvent.click(summary);
    expect(body).not.toBeVisible();
    fireEvent.click(summary);
    expect(markNotificationsRead).toHaveBeenCalledTimes(1);
  });

  it('keeps guest read status when reopening but starts with all announcements collapsed', async () => {
    vi.mocked(fetchPublishedNotifications).mockResolvedValue([notification]);
    render(<NotificationCenter />);
    const trigger = screen.getByRole('button', { name: '公告' });
    fireEvent.click(trigger);
    fireEvent.click(await screen.findByText(notification.title));
    expect(localStorage.getItem('pudding:read-notifications')).toBe(JSON.stringify([notification.id]));
    expect(markNotificationsRead).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '关闭公告' }));
    fireEvent.click(trigger);
    expect(screen.getByText('已读')).toBeVisible();
    expect(screen.getByText(notification.content)).not.toBeVisible();
  });

  it('marks only unread items from all categories without expanding them', async () => {
    authState.isLoggedIn = true;
    vi.mocked(fetchPublishedNotifications).mockResolvedValue([
      notification,
      { ...notification, id: '2', title: '更新日志', category: 'update', is_read: true },
      { ...notification, id: '3', title: '维护预告', category: 'maintenance' },
    ]);
    render(<NotificationCenter />);
    fireEvent.click(screen.getByRole('button', { name: '公告' }));

    expect(await screen.findByText('2 条未读')).toBeVisible();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '全部标为已读' }));
    expect(markNotificationsRead).toHaveBeenCalledWith([notification.id, '3']);
    expect(screen.getAllByText('已读')).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: /已读/, expanded: false })).toHaveLength(3);
  });
});
