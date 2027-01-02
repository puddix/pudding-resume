import { describe, expect, it } from 'vitest';
import { calculateResumePopoverPosition as place } from './useResumeMenu';

describe('resume popover placement', () => {
  const viewport = { width: 390, height: 844 };
  const menu = { width: 148, height: 142 };
  const anchor = (top: number, right = 350) => ({ top, right, bottom: top + 28 });

  it.each([142, 196])('prefers the top with an 8px gap for a %ipx menu', height => {
    expect(place(anchor(400), viewport, { ...menu, height })).toMatchObject({
      side: 'top', top: 400 - height - 8, left: 202,
    });
  });

  it('includes the top safe area when deciding to flip', () => {
    expect(place(anchor(161), viewport, menu)).toMatchObject({ side: 'bottom', top: 197 });
    expect(place(anchor(162), viewport, menu).side).toBe('top');
  });

  it('waits for 16px of extra space before switching back', () => {
    expect(place(anchor(177), viewport, menu, 'bottom').side).toBe('bottom');
    expect(place(anchor(178), viewport, menu, 'bottom').side).toBe('top');
    expect(place(anchor(170), { width: 390, height: 280 }, menu, 'bottom').side).toBe('top');
  });

  it('limits height on the larger side without covering the trigger', () => {
    const small = { width: 320, height: 180 };
    expect(place(anchor(2, 90), small, menu)).toMatchObject({
      top: 38, left: 12, side: 'bottom', maxHeight: 130,
    });
    expect(place(anchor(120), small, menu)).toMatchObject({
      top: 12, side: 'top', maxHeight: 100,
    });
    expect(place(anchor(78), small, menu, 'bottom').side).toBe('bottom');
  });

  it('keeps the wider rename form inside the visible viewport', () => {
    const form = { width: 240, height: 142 };
    expect(place(anchor(520, 390), viewport, form)).toMatchObject({ top: 370, left: 138 });
    expect(place(anchor(210), { width: 200, height: 400, offsetLeft: 160, offsetTop: 150 }, form))
      .toMatchObject({ top: 246, left: 172, maxWidth: 176, side: 'bottom' });
  });
});
