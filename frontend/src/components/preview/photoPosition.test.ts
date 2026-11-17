import { describe,expect,it } from 'vitest';
import { clampPhotoPosition,isActiveFloatingPhoto,movePhotoPosition } from './photoPosition';

const position = { x: 640, y: 80, pageIndex: 0, layoutId: 'ordrin' };

describe('floating portrait coordinates', () => {
  it('keeps the complete portrait inside the paper', () => {
    expect(clampPhotoPosition(
      { ...position, x: 900, y: -20 },
      { width: 100, height: 133 },
      { width: 794, height: 1123 },
    )).toEqual({ ...position, x: 694, y: 0 });
  });

  it('converts scaled pointer movement back to paper coordinates', () => {
    expect(movePhotoPosition(
      position,
      -40,
      20,
      0.5,
      { width: 100, height: 133 },
      { width: 794, height: 1123 },
    )).toEqual({ ...position, x: 560, y: 120 });
  });

  it('activates a saved position only for its supported layout and first page', () => {
    expect(isActiveFloatingPhoto('ordrin', true, 'floating', position)).toBe(true);
    expect(isActiveFloatingPhoto('skyveil', true, 'floating', position)).toBe(false);
    expect(isActiveFloatingPhoto('ordrin', false, 'floating', position)).toBe(false);
    expect(isActiveFloatingPhoto('ordrin', true, 'flow', position)).toBe(false);
  });
});
