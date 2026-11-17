import { describe,expect,it } from 'vitest';
import {
  clampPhotoPosition,
  isActiveFloatingPhoto,
  movePhotoPosition,
  snapPhotoPosition,
} from './photoPosition';

const position = { x: 640, y: 80, pageIndex: 0, layoutId: 'ordrin' };
const pageMarginBounds = { left: 60, top: 60, right: 734, bottom: 1063 };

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

  it('snaps independently to page-margin edges and reports both guides at a corner', () => {
    expect(snapPhotoPosition(
      { ...position, x: 65, y: 925 },
      { width: 100, height: 133 },
      { width: 794, height: 1123 },
      pageMarginBounds,
      8,
    )).toEqual({
      position: { ...position, x: 60, y: 930 },
      guides: {
        vertical: { position: 60, alignment: 'left' },
        horizontal: { position: 1063, alignment: 'bottom' },
      },
    });
  });

  it('snaps the portrait centre to both paper centre lines', () => {
    expect(snapPhotoPosition(
      { ...position, x: 350, y: 500 },
      { width: 100, height: 123 },
      { width: 794, height: 1123 },
      pageMarginBounds,
      8,
    )).toEqual({
      position: { ...position, x: 347, y: 500 },
      guides: {
        vertical: { position: 397, alignment: 'center' },
        horizontal: { position: 561.5, alignment: 'center' },
      },
    });
  });

  it('leaves the position and guides unchanged outside the snap distance', () => {
    expect(snapPhotoPosition(
      { ...position, x: 120, y: 200 },
      { width: 100, height: 133 },
      { width: 794, height: 1123 },
      pageMarginBounds,
      8,
    )).toEqual({
      position: { ...position, x: 120, y: 200 },
      guides: {},
    });
  });

  it('uses the supplied page margin instead of snapping to the paper edge', () => {
    expect(snapPhotoPosition(
      { ...position, x: 3, y: 4 },
      { width: 100, height: 133 },
      { width: 794, height: 1123 },
      pageMarginBounds,
      8,
    )).toEqual({
      position: { ...position, x: 3, y: 4 },
      guides: {},
    });
  });

  it('activates a saved position only for its supported layout and first page', () => {
    expect(isActiveFloatingPhoto('ordrin', true, 'floating', position)).toBe(true);
    expect(isActiveFloatingPhoto('skyveil', true, 'floating', position)).toBe(false);
    expect(isActiveFloatingPhoto('ordrin', false, 'floating', position)).toBe(false);
    expect(isActiveFloatingPhoto('ordrin', true, 'flow', position)).toBe(false);
  });
});
