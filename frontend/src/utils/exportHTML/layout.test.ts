import { afterEach, describe, expect, it } from 'vitest';
import { applyExportTitleRowLayout } from './layout';

describe('applyExportTitleRowLayout', () => {
  afterEach(() => {
    document.body.innerHTML = '';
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
