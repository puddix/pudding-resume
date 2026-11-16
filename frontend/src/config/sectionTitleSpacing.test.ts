import { describe, expect, it } from 'vitest';
import { layoutRegistry } from '../registry/layouts';
import { createExportThemeSettings } from '../hooks/useExportJSON';
import { DEFAULT_THEME, normalizeThemeSettings } from '../types/resume';
import {
  buildSectionTitleSpacingCSS,
  getSectionTitleSpacingBase,
  getSectionTitleSpacingOptions,
} from './sectionTitleSpacing';

describe('section title spacing for registered layouts', () => {
  it.each(Object.keys(layoutRegistry))('%s displays its existing spacing and round-trips it in JSON', (layoutId) => {
    const layoutCSS = layoutRegistry[layoutId].css;
    const base = getSectionTitleSpacingBase(layoutId);
    const headerRule = layoutCSS.match(/\.section-header\s*\{([^}]*)\}/)?.[1];
    const bottom = headerRule?.match(/margin-bottom:\s*([\d.]+)(px|mm)/)
      ?? headerRule?.match(/margin:\s*0\s+0\s+([\d.]+)(px|mm)/);
    const sectionRules = [...layoutCSS.matchAll(/\[data-page-section\]\s*\{([^}]*)\}/g)];
    const lastSectionRule = sectionRules[sectionRules.length - 1]?.[1];
    const top = lastSectionRule?.match(/margin-bottom:\s*([\d.]+)(px|mm)/);

    expect(top?.[2] ?? 'px').toBe('px');
    expect(bottom?.[2] ?? 'px').toBe('px');
    expect(base.top).toBe(top ? Number(top[1]) : 20);
    expect(base.bottom).toBe(bottom ? Number(bottom[1]) : 10);
    for (const rule of layoutCSS.matchAll(/(?:\.section-header|\[data-page-section\])\s*\{([^}]*)\}/g)) {
      expect(rule[1]).not.toMatch(/(?:^|\n)\s*margin(?:-bottom)?:[^;]*mm/);
    }
    expect(base.top).toBeGreaterThan(0);
    expect(base.bottom).toBeGreaterThan(0);
    expect(getSectionTitleSpacingOptions(base.top)).toContain(base.top);
    expect(getSectionTitleSpacingOptions(base.bottom)).toContain(base.bottom);

    const exported = createExportThemeSettings({ ...DEFAULT_THEME, layoutId });
    expect(exported.pageLayout.sectionTitleMarginTop).toBeCloseTo(base.top, 3);
    expect(exported.pageLayout.sectionTitleMarginBottom).toBeCloseTo(base.bottom, 3);
    const restored = normalizeThemeSettings(exported);
    expect(restored.typography.sectionTitleMarginTop).toBe(0);
    expect(restored.typography.sectionTitleMarginBottom).toBe(0);

    const override = buildSectionTitleSpacingCSS(layoutId, -base.top, -base.bottom);
    expect(override).toContain('[data-title-spacing-custom]');
    expect(override.match(/margin-bottom: 0px !important/g)).toHaveLength(2);
  });

  it.each(Object.keys(layoutRegistry))('%s applies selected spacing over its layout rules', (layoutId) => {
    const base = getSectionTitleSpacingBase(layoutId);
    const paper = document.createElement('div');
    paper.className = 'resume-paper';
    paper.dataset.layout = layoutId;
    const column = document.createElement('div');
    column.className = 'left-sidebar-two-column-main';
    const section = document.createElement('div');
    section.dataset.pageSection = 'projects';
    section.dataset.titleSpacingCustom = '';
    const header = document.createElement('div');
    header.className = 'section-header';
    section.append(header);
    column.append(section);
    paper.append(column);
    const style = document.createElement('style');
    style.textContent = layoutRegistry[layoutId].css
      + buildSectionTitleSpacingCSS(layoutId, 12 - base.top, 6 - base.bottom);
    document.head.append(style);
    document.body.append(paper);

    expect(getComputedStyle(section).marginBottom).toBe('12px');
    expect(getComputedStyle(header).marginBottom).toBe('6px');

    paper.remove();
    style.remove();
  });

  it('preserves compact personal-header spacing when the global top margin changes', () => {
    const paper = document.createElement('div');
    paper.className = 'resume-paper';
    paper.dataset.layout = 'ordrin';
    const section = document.createElement('div');
    section.className = 'personal-header-compact';
    section.dataset.pageSection = 'personal';
    section.dataset.titleSpacingCustom = '';
    paper.append(section);
    const style = document.createElement('style');
    style.textContent = `
      .resume-paper[data-layout] .personal-header-compact {
        margin-bottom: calc(6px - 20px) !important;
      }
      ${buildSectionTitleSpacingCSS('ordrin', -2, 0)}
    `;
    document.head.append(style);
    document.body.append(paper);

    expect(getComputedStyle(section).marginBottom).toBe('calc(-14px)');

    paper.remove();
    style.remove();
  });

  it('keeps the ordrin title-to-underline gap fixed when the lower margin changes', () => {
    const paper = document.createElement('div');
    paper.className = 'resume-paper';
    paper.dataset.layout = 'ordrin';
    const section = document.createElement('div');
    section.dataset.pageSection = 'education';
    const header = document.createElement('div');
    header.className = 'section-header';
    section.append(header);
    paper.append(section);
    const style = document.createElement('style');
    style.textContent = layoutRegistry.ordrin.css
      + buildSectionTitleSpacingCSS('ordrin', 0, -14);
    document.head.append(style);
    document.body.append(paper);

    expect(getComputedStyle(header).paddingBottom).toBe('4px');
    expect(getComputedStyle(header).marginBottom).toBe('0px');

    paper.remove();
    style.remove();
  });
});
