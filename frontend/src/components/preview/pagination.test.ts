import { describe, expect, it } from 'vitest';
import { collectPaginationBoundaries } from './pagination';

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
