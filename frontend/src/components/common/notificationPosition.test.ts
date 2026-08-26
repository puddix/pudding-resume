import { describe, expect, it } from 'vitest';
import { getNotificationPanelPosition } from './notificationPosition';

describe('getNotificationPanelPosition', () => {
  it('places the panel below the notification icon and aligns their right edges', () => {
    const position = getNotificationPanelPosition(
      { left: 68, right: 104, top: 12, bottom: 48 },
      { panelWidth: 390, viewportWidth: 1200, gap: 8, margin: 12 },
    );

    expect(position).toEqual({ left: 12, top: 56 });
  });

  it('keeps the panel right-aligned to an icon when there is enough room', () => {
    const position = getNotificationPanelPosition(
      { left: 900, right: 936, top: 12, bottom: 48 },
      { panelWidth: 390, viewportWidth: 1200, gap: 8, margin: 12 },
    );

    expect(position).toEqual({ left: 546, top: 56 });
  });

  it('keeps the panel inside the viewport on narrow screens', () => {
    const position = getNotificationPanelPosition(
      { left: 300, right: 336, top: 12, bottom: 48 },
      { panelWidth: 336, viewportWidth: 360, gap: 8, margin: 12 },
    );

    expect(position).toEqual({ left: 12, top: 56 });
  });
});
