import { describe,expect,it } from 'vitest';
import {
  clampPhotoPosition,
  isActiveFloatingPhoto,
  movePhotoPosition,
  resizePhotoFromCorner,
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

  it('resizes from the top-right handle without changing the aspect ratio or bottom-left anchor', () => {
    const resized = resizePhotoFromCorner(
      { ...position, x: 620, y: 60 },
      { width: 90, height: 120 },
      30,
      -40,
      1,
      { width: 794, height: 1123 },
      'top-right',
      32,
      240,
    );

    expect(resized).toEqual({
      position: { ...position, x: 620, y: 20 },
      size: { width: 120, height: 160 },
    });
    expect(resized.size.width / resized.size.height).toBe(3 / 4);
    expect(resized.position.y + resized.size.height).toBe(180);
  });

  it('resizes from the bottom-left handle without changing the aspect ratio or top-right anchor', () => {
    const resized = resizePhotoFromCorner(
      { ...position, x: 620, y: 60 },
      { width: 90, height: 120 },
      -30,
      40,
      1,
      { width: 794, height: 1123 },
      'bottom-left',
      32,
      240,
    );

    expect(resized).toEqual({
      position: { ...position, x: 590, y: 60 },
      size: { width: 120, height: 160 },
    });
    expect(resized.size.width / resized.size.height).toBe(3 / 4);
    expect(resized.position.x + resized.size.width).toBe(710);
  });

  it('honors size and paper bounds while resizing', () => {
    expect(resizePhotoFromCorner(
      { ...position, x: 700, y: 20 },
      { width: 60, height: 80 },
      400,
      -400,
      1,
      { width: 794, height: 1123 },
      'top-right',
      32,
      240,
    )).toEqual({
      position: { ...position, x: 700, y: 0 },
      size: { width: 75, height: 100 },
    });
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
