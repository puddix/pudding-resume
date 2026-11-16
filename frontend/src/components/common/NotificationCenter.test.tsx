import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('NotificationCenter positioning', () => {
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

  it('anchors the floating panel below the notification button', () => {
    render(<NotificationCenter />);
    const trigger = screen.getByRole('button', { name: '通知' });
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      left: 68, right: 104, top: 12, bottom: 48,
      width: 36, height: 36, x: 68, y: 12, toJSON: () => ({}),
    });

    fireEvent.click(trigger);

    const panel = screen.getByRole('dialog', { name: '通知' });
    expect(panel.style.left).toBe('12px');
    expect(panel.style.top).toBe('56px');
  });

  it('measures the trigger before mounting the panel for the first time', () => {
    render(<NotificationCenter />);
    const trigger = screen.getByRole('button', { name: '通知' });
    const expandedStatesDuringMeasurement: Array<string | null> = [];
    vi.spyOn(trigger, 'getBoundingClientRect').mockImplementation(() => {
      expandedStatesDuringMeasurement.push(trigger.getAttribute('aria-expanded'));
      return {
        left: 900, right: 936, top: 12, bottom: 48,
        width: 36, height: 36, x: 900, y: 12, toJSON: () => ({}),
      };
    });

    fireEvent.click(trigger);

    expect(expandedStatesDuringMeasurement[0]).toBe('false');
  });

  it('opens with the empty state immediately while notifications load in the background', () => {
    vi.mocked(fetchPublishedNotifications).mockImplementation(() => new Promise(() => {}));
    render(<NotificationCenter />);

    fireEvent.click(screen.getByRole('button', { name: '通知' }));

    expect(screen.getByText('暂时没有通知')).toBeTruthy();
    expect(screen.queryByLabelText('正在加载通知')).toBeNull();
  });

  it('shows unread notifications as a dot without a number', async () => {
    vi.mocked(fetchPublishedNotifications).mockResolvedValue([notification]);
    render(<NotificationCenter />);

    const trigger = screen.getByRole('button', { name: '通知' });
    await waitFor(() => {
      expect(trigger.querySelector('span')).not.toBeNull();
    });
    expect(trigger.querySelector('span')?.textContent).toBe('');
  });

  it('uses the server read state for a logged-in user', async () => {
    authState.isLoggedIn = true;
    vi.mocked(fetchPublishedNotifications).mockResolvedValue([{ ...notification, is_read: true }]);
    render(<NotificationCenter />);

    fireEvent.click(screen.getByRole('button', { name: '通知' }));

    const title = await screen.findByText('系统通知');
    expect(title.closest('button')?.className).toContain('opacity-70');
    expect(screen.getByText('0 条未读')).toBeTruthy();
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

  it('persists a clicked notification to the server for a logged-in user', async () => {
    authState.isLoggedIn = true;
    vi.mocked(fetchPublishedNotifications).mockResolvedValue([{ ...notification, is_read: false }]);
    render(<NotificationCenter />);
    fireEvent.click(screen.getByRole('button', { name: '通知' }));

    fireEvent.click(await screen.findByText('系统通知'));

    expect(markNotificationsRead).toHaveBeenCalledWith([notification.id]);
    expect(screen.getByText('0 条未读')).toBeTruthy();
  });
});
