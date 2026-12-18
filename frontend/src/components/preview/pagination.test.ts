import { describe, expect, it } from 'vitest';
import { collectPaginationBoundaries, computeProtectedPageBreaks } from './pagination';

function rect(top: number, bottom: number): DOMRect {
  return {
    x: 0,
    y: top,
    top,
    bottom,
    left: 0,
    right: 400,
    width: 400,
    height: bottom - top,
    toJSON: () => ({}),
  };
}

describe('collectPaginationBoundaries', () => {
  it('normalizes element ranges measured inside a scaled preview', () => {
    const flowRoot = document.createElement('div');
    const atom = document.createElement('div');
    atom.dataset.pageAtom = '';
    flowRoot.append(atom);

    flowRoot.getBoundingClientRect = () => rect(100, 700);
    atom.getBoundingClientRect = () => rect(350, 650);

    const result = collectPaginationBoundaries(flowRoot, 1200, 1000, 0.5);

    expect(result.protectedRanges).toContainEqual({
      start: 500,
      end: 1100,
      priority: 60,
      allowInternalBreaks: false,
    });
  });
});

describe('computeProtectedPageBreaks', () => {
  it('moves a page break before every overlapping non-splittable range', () => {
    const result = computeProtectedPageBreaks(
      [0, 60, 80, 90, 100, 120, 180, 200],
      [
        { start: 90, end: 120, priority: 90 },
        { start: 80, end: 130, priority: 80 },
      ],
      200,
      100,
    );

    expect(result).toEqual([0, 80, 180, 200]);
  });

  it('keeps the project header, divider and first item together at 97% zoom', () => {
    const root = document.createElement('div');
    root.innerHTML = '<section data-page-section><header data-page-section-header></header>' +
      '<div data-page-entry><p data-page-atom data-page-splittable="true"></p></div></section>';
    root.getBoundingClientRect = () => rect(30, 1300);
    const boxes = [[940.25, 1200], [940.25, 978], [990, 1200], [1020, 1080]];
    root.querySelectorAll('*').forEach((element, i) => {
      const [top, bottom] = boxes[i];
      element.getBoundingClientRect = () => rect(30 + top * 0.97, 30 + bottom * 0.97);
    });
    const { breakPoints, protectedRanges, internalBreakPoints } = collectPaginationBoundaries(root, 1200, 1000, 0.97);
    const pages = computeProtectedPageBreaks(breakPoints, protectedRanges, 1200, 1000, internalBreakPoints);
    expect(pages).toHaveLength(3);
    expect(pages[1]).toBeCloseTo(940.25);
  });

  it('checks a backed-up break against an earlier heading', () => {
    expect(computeProtectedPageBreaks([70, 90], [
      { start: 70, end: 95, priority: 90 },
      { start: 90, end: 110, priority: 70 },
    ], 160, 100)).toEqual([0, 70, 160]);
  });

  it('only splits a paragraph between measured lines', () => {
    const ranges = [{ start: 60, end: 140, priority: 60, allowInternalBreaks: true }];
    expect(computeProtectedPageBreaks([60, 98], ranges, 150, 100, [92.5])).toEqual([0, 92.5, 150]);
  });

  it('rejects a sidebar line break through a line in a multi-page paragraph', () => {
    const ranges = [
      { start: 0, end: 180, priority: 60, allowInternalBreaks: true, lineBreaks: new Set([85]) },
      { start: 0, end: 99, priority: 60, allowInternalBreaks: true, lineBreaks: new Set([85, 96]) },
    ];
    expect(computeProtectedPageBreaks([], ranges, 180, 100, [85, 96])).toEqual([0, 85, 180]);
  });

  it('does not truncate documents after 50 pages', () => {
    expect(computeProtectedPageBreaks([], [], 5200, 100)).toHaveLength(53);
  });
});
