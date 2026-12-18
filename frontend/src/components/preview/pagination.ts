/**
 * Resume preview pagination algorithm.
 *
 * Pure DOM-measurement + break-point computation logic, extracted from
 * PreviewComponents.tsx. Has no React dependency, so it can be unit-tested
 * in isolation.
 *
 * The algorithm measures rendered DOM elements, identifies "protected ranges"
 * (sections/entries/atoms that should not be split across pages), then picks
 * optimal page-break offsets that respect those protections.
 */

export interface PageProtectedRange {
  start: number;
  end: number;
  priority: number;
  allowInternalBreaks?: boolean;
  lineBreaks?: ReadonlySet<number>;
}

/** mm → CSS px (96dpi) */
export const MM_TO_PX = 3.779527559;
export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
export const PAGE_GAP_PX = 24;

const PAGE_BREAK_EPSILON = 0.5;
const SECTION_PROTECTION_PRIORITY = 100;
const SECTION_INTRO_PRIORITY = 90;
const ENTRY_PROTECTION_PRIORITY = 80;
const ENTRY_INTRO_PRIORITY = 70;
const ATOM_PROTECTION_PRIORITY = 60;

function clampPageOffset(value: number, totalHeight: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(totalHeight, value));
}

function uniqueSortedNumbers(values: number[], totalHeight: number): number[] {
  return [...new Set(values.map((value) => clampPageOffset(value, totalHeight)))].sort((a, b) => a - b);
}

function normalizeMeasurementScale(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 1;
}

function getElementRange(
  element: HTMLElement,
  rootTop: number,
  totalHeight: number,
  measurementScale: number,
): PageProtectedRange | null {
  const rect = element.getBoundingClientRect();
  const scale = normalizeMeasurementScale(measurementScale);
  const start = clampPageOffset((rect.top - rootTop) / scale, totalHeight);
  const end = clampPageOffset((rect.bottom - rootTop) / scale, totalHeight);
  if (end - start <= PAGE_BREAK_EPSILON) return null;
  return { start, end, priority: ATOM_PROTECTION_PRIORITY };
}

function collectTextLineBreakPoints(
  element: HTMLElement,
  rootTop: number,
  totalHeight: number,
  measurementScale: number,
  minLinesBeforeBreak = 2,
): number[] {
  const scale = normalizeMeasurementScale(measurementScale);
  const fragments: { top: number; bottom: number }[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();

  while (node) {
    if (node.textContent?.trim()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      Array.from(range.getClientRects()).forEach((rect) => {
        if (rect.height > 0) fragments.push({ top: rect.top, bottom: rect.bottom });
      });
      range.detach();
    }
    node = walker.nextNode();
  }

  // Inline emphasis and list markers can produce several rectangles on one line.
  fragments.sort((a, b) => a.top - b.top);
  const lines: typeof fragments = [];
  for (const fragment of fragments) {
    const previous = lines[lines.length - 1];
    if (previous && fragment.top < previous.bottom) {
      previous.bottom = Math.max(previous.bottom, fragment.bottom);
    } else {
      lines.push(fragment);
    }
  }
  return lines.slice(minLinesBeforeBreak).map((line, i) => {
    const gapCenter = (lines[i + minLinesBeforeBreak - 1].bottom + line.top) / 2;
    return clampPageOffset((gapCenter - rootTop) / scale, totalHeight);
  });
}

function isSplittableTextAtom(element: HTMLElement | null): boolean {
  return element?.dataset.pageSplittable === 'true';
}

export function computeProtectedPageBreaks(
  validBreakPoints: number[],
  protectedRanges: PageProtectedRange[],
  totalContentHeight: number,
  pageContentHeight: number,
  internalBreakPoints: number[] = [],
): number[] {
  if (!Number.isFinite(totalContentHeight) || !Number.isFinite(pageContentHeight)) return [0];
  const totalHeight = Math.max(0, totalContentHeight);
  const pageHeight = Math.max(1, pageContentHeight);
  const internal = new Set(internalBreakPoints);
  const ranges = protectedRanges.filter(({ start, end, lineBreaks }) =>
    end > start && (end - start <= pageHeight + PAGE_BREAK_EPSILON || !!lineBreaks?.size),
  );
  const candidates = uniqueSortedNumbers([
    ...validBreakPoints, ...internal, ...ranges.map(({ start }) => start),
  ], totalHeight);
  const pageOffsets = [0];
  let start = 0;
  let cursor = 0;
  while (totalHeight - start > pageHeight + PAGE_BREAK_EPSILON) {
    const limit = start + pageHeight;
    while (cursor < candidates.length && candidates[cursor] <= limit) cursor++;

    // Prefer a safe boundary close to page capacity. An arbitrary early DOM
    // boundary can otherwise waste most of a page.
    const lookback = Math.max(24, pageHeight * 0.08);
    const isBlocked = (point: number) => ranges.some((range) =>
      point > range.start + PAGE_BREAK_EPSILON && point < range.end - PAGE_BREAK_EPSILON &&
      !(range.allowInternalBreaks && (range.lineBreaks ?? internal).has(point)),
    );
    let next: number | undefined;
    for (let i = cursor - 1; i >= 0 && candidates[i] > start + PAGE_BREAK_EPSILON; i--) {
      const point = candidates[i];
      if (point < limit - lookback) break;
      if (!isBlocked(point)) {
        next = point;
        break;
      }
    }
    if (next === undefined) {
      // If the page limit lands inside protected content, back up to the
      // opening of that content, or to a paragraph-specific line gap.
      const crossing = ranges.filter((range) =>
        range.start < limit - PAGE_BREAK_EPSILON && range.end > limit + PAGE_BREAK_EPSILON,
      );
      const fixed = crossing.filter((range) => !range.allowInternalBreaks);
      if (fixed.length && fixed.every((range) => range.start > start + PAGE_BREAK_EPSILON)) {
        const beforeContent = Math.min(...fixed.map((range) => range.start));
        const safeStarts = candidates.slice(0, cursor).filter((point) =>
          point > start + PAGE_BREAK_EPSILON && point <= beforeContent + PAGE_BREAK_EPSILON && !isBlocked(point),
        );
        next = safeStarts[safeStarts.length - 1];
      } else if (crossing.length && fixed.length === 0) {
        const legal = candidates.filter((point) =>
          point > start + PAGE_BREAK_EPSILON && point <= limit + PAGE_BREAK_EPSILON &&
          crossing.every((range) => (range.lineBreaks ?? internal).has(point)),
        );
        next = legal[legal.length - 1];
      }
    }
    if (next === undefined || next <= start + PAGE_BREAK_EPSILON) next = limit;
    pageOffsets.push(next);
    start = next;
  }
  if (totalHeight > start) pageOffsets.push(totalHeight);
  return pageOffsets;
}

export function collectPaginationBoundaries(
  flowRoot: HTMLElement,
  totalHeight: number,
  pageContentHeight: number,
  measurementScale = 1,
) {
  const rootTop = flowRoot.getBoundingClientRect().top;
  // DOMRect coordinates include the preview's CSS transform while scrollHeight
  // and page dimensions remain unscaled, so keep every boundary in layout pixels.
  const scale = normalizeMeasurementScale(measurementScale);
  const breakPoints = new Set<number>([0, totalHeight]);
  const internalBreakPoints = new Set<number>();
  const protectedRanges: PageProtectedRange[] = [];

  const addBreakPoint = (value: number) => {
    breakPoints.add(clampPageOffset(value, totalHeight));
  };

  const addInternalBreakPoint = (value: number) => {
    const normalized = clampPageOffset(value, totalHeight);
    breakPoints.add(normalized);
    internalBreakPoints.add(normalized);
  };

  const atomLines = new Map<HTMLElement, Set<number>>();
  const addRange = (range: PageProtectedRange | null, priority: number, atom?: HTMLElement | null) => {
    if (!range) return;
    const lines = atom ? atomLines.get(atom) : undefined;
    const normalized: PageProtectedRange = {
      start: clampPageOffset(range.start, totalHeight),
      end: clampPageOffset(range.end, totalHeight),
      priority,
      allowInternalBreaks: !!lines,
    };
    if (lines) {
      normalized.lineBreaks = lines;
      // Keep the heading with the opening lines even for multi-page paragraphs.
      const firstBreak = lines.values().next().value;
      if (priority !== ATOM_PROTECTION_PRIORITY && firstBreak !== undefined &&
          normalized.end - normalized.start > pageContentHeight) normalized.end = firstBreak;
    }
    if (normalized.end - normalized.start <= PAGE_BREAK_EPSILON) return;
    addBreakPoint(normalized.start);
    addBreakPoint(normalized.end);
    protectedRanges.push(normalized);
  };

  const addRangeBoundaries = (range: PageProtectedRange | null) => {
    if (!range) return;
    addBreakPoint(range.start);
    addBreakPoint(range.end);
  };

  flowRoot.querySelectorAll<HTMLElement>('[data-page-atom]').forEach((atom) => {
    const range = getElementRange(atom, rootTop, totalHeight, scale);
    if (!range) return;
    if (isSplittableTextAtom(atom) || range.end - range.start > pageContentHeight) {
      const lines = collectTextLineBreakPoints(atom, rootTop, totalHeight, scale);
      atomLines.set(atom, new Set(lines));
      lines.forEach(addInternalBreakPoint);
    }
    addRange(range, ATOM_PROTECTION_PRIORITY, atom);
  });

  flowRoot.querySelectorAll<HTMLElement>('[data-page-section]').forEach((section) => {
    const sectionRange = getElementRange(section, rootTop, totalHeight, scale);
    addRangeBoundaries(sectionRange);

    const header = section.querySelector<HTMLElement>('[data-page-section-header]');
    const first = section.querySelector<HTMLElement>('[data-page-entry], [data-page-atom]');
    const firstContent = first?.querySelector<HTMLElement>('[data-page-atom]') ?? first;
    const headerRange = header ? getElementRange(header, rootTop, totalHeight, scale) : null;
    const firstContentRange = firstContent ? getElementRange(firstContent, rootTop, totalHeight, scale) : null;
    addRange(headerRange, SECTION_PROTECTION_PRIORITY);
    if (headerRange && firstContentRange) {
      addRange(
        { start: headerRange.start, end: firstContentRange.end, priority: SECTION_INTRO_PRIORITY },
        SECTION_INTRO_PRIORITY,
        firstContent,
      );
    } else if (!firstContent) {
      addRange(sectionRange, SECTION_PROTECTION_PRIORITY);
    }
  });

  flowRoot.querySelectorAll<HTMLElement>('[data-page-entry]').forEach((entry) => {
    const entryRange = getElementRange(entry, rootTop, totalHeight, scale);
    addRangeBoundaries(entryRange);

    const firstAtom = entry.querySelector<HTMLElement>('[data-page-atom]');
    const firstAtomRange = firstAtom ? getElementRange(firstAtom, rootTop, totalHeight, scale) : null;
    if (entryRange && firstAtomRange) {
      addRange(
        { start: entryRange.start, end: firstAtomRange.end, priority: ENTRY_INTRO_PRIORITY },
        ENTRY_INTRO_PRIORITY,
        firstAtom,
      );
    } else {
      addRange(entryRange, ENTRY_PROTECTION_PRIORITY);
    }
  });

  flowRoot.querySelectorAll<HTMLElement>('[data-page-keep-with-next]').forEach((element) => {
    const currentRange = getElementRange(element, rootTop, totalHeight, scale);
    if (!currentRange) return;
    let next = element.nextElementSibling as HTMLElement | null;
    while (next && !next.matches('[data-page-atom], [data-page-entry]')) {
      const nested = next.querySelector<HTMLElement>('[data-page-atom], [data-page-entry]');
      if (nested) {
        next = nested;
        break;
      }
      next = next.nextElementSibling as HTMLElement | null;
    }
    const nextRange = next ? getElementRange(next, rootTop, totalHeight, scale) : null;
    if (nextRange) {
      addRange(
        { start: currentRange.start, end: nextRange.end, priority: ENTRY_INTRO_PRIORITY },
        ENTRY_INTRO_PRIORITY,
        next,
      );
    }
  });

  return {
    breakPoints: Array.from(breakPoints).sort((a, b) => a - b),
    internalBreakPoints: Array.from(internalBreakPoints).sort((a, b) => a - b),
    protectedRanges,
  };
}
