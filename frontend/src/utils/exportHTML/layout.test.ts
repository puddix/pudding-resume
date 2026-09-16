import { afterEach, describe, expect, it } from 'vitest';
import { applyExportTitleRowLayout } from './layout';

describe('applyExportTitleRowLayout', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('lets both three-column title fields reflow after computed styles are inlined', () => {
    const root = document.createElement('div');
    root.innerHTML = `
      <div class="entry-title-row grid grid-cols-3" style="height: 21px">
        <span class="min-w-0" data-entry-title-wrap="true" style="width: 180px; height: 21px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${'标题'.repeat(100)}</span>
        <span class="min-w-0" data-entry-title-wrap="true" style="width: 180px; height: 21px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${'副标题'.repeat(100)}</span>
        <span class="whitespace-nowrap">2023-01 - 2024-12</span>
      </div>
    `;

    applyExportTitleRowLayout(root);

    root.querySelectorAll<HTMLElement>('[data-entry-title-wrap="true"]').forEach((field) => {
      expect(field.style.whiteSpace).toBe('normal');
      expect(field.style.overflowWrap).toBe('anywhere');
      expect(field.style.height).toBe('auto');
      expect(field.style.width).toBe('auto');
      expect(field.style.overflow).toBe('visible');
      expect(field.style.textOverflow).toBe('clip');
      expect(field.style.flex).toBe('');
    });
    expect(root.querySelector<HTMLElement>('.entry-title-row')?.style.height).toBe('auto');
    expect(root.querySelector('.whitespace-nowrap')?.classList.contains('whitespace-nowrap')).toBe(true);
  });

  it('allows a long compact primary title to wrap while keeping its subtitle intact', () => {
    const root = document.createElement('div');
    root.innerHTML = `
      <div class="entry-title-row">
        <div class="min-w-0">
          <span data-entry-title-primary="true">A very long project title</span>
          <span data-entry-title-secondary="true">Project role</span>
        </div>
        <span>2023-01 - 2024-12</span>
      </div>
    `;

    applyExportTitleRowLayout(root);

    const primary = root.querySelector<HTMLElement>('[data-entry-title-primary="true"]');
    const secondary = root.querySelector<HTMLElement>('[data-entry-title-secondary="true"]');

    expect(primary?.style.getPropertyValue('white-space')).toBe('normal');
    expect(primary?.style.getPropertyValue('overflow-wrap')).toBe('anywhere');
    expect(primary?.style.getPropertyValue('min-width')).toBe('0');
    expect(primary?.style.getPropertyValue('flex-shrink')).toBe('1');

    expect(secondary?.style.getPropertyValue('white-space')).toBe('nowrap');
    expect(secondary?.style.getPropertyValue('flex-shrink')).toBe('0');
  });
});
