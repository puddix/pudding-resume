import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';

vi.mock('../../api/notifications', () => ({
  fetchPublishedNotifications: vi.fn().mockResolvedValue([]),
}));

import { NotificationCenter } from './NotificationCenter';

describe('NotificationCenter positioning', () => {
  afterEach(cleanup);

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
});
