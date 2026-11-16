// Pixel defaults from each layout's section wrapper and .section-header CSS.
// The top value represents the main column's common section gap; the sidebar
// layout has a slightly larger sidebar gap that remains untouched by default.
const SECTION_TITLE_SPACING: Record<string, { top: number; bottom: number }> = {
  skyveil: { top: 20, bottom: 10 },
  cyanblu: { top: 20, bottom: 14 },
  ordrin: { top: 20, bottom: 14 },
  'left-sidebar-two-column': { top: 15.9, bottom: 11.3 },
  centerline: { top: 15.1, bottom: 10.6 },
  'classic-horizontal': { top: 15.1, bottom: 9.4 },
  'blueprint-icons': { top: 15.9, bottom: 9.8 },
  'monochrome-rings': { top: 18.9, bottom: 15.1 },
  'teal-ribbon-wave': { top: 17, bottom: 12.1 },
  'blue-banner-icons': { top: 15.9, bottom: 9.4 },
  'azure-sidebar': { top: 15.9, bottom: 11.3 },
};

export function getSectionTitleSpacingBase(layoutId: string): { top: number; bottom: number } {
  return SECTION_TITLE_SPACING[layoutId] ?? SECTION_TITLE_SPACING.skyveil;
}

export function getSectionTitleSpacingOptions(base: number): number[] {
  return [...new Set([...Array.from({ length: 17 }, (_, i) => i * 2), base])]
    .sort((a, b) => a - b);
}

export function buildSectionTitleSpacingCSS(
  layoutId: string,
  topAdjustment: number,
  bottomAdjustment: number,
): string {
  const base = getSectionTitleSpacingBase(layoutId);
  return `
    ${topAdjustment === 0 ? '' : `
      .resume-paper[data-layout] [data-page-section][data-title-spacing-custom]:not(.personal-header-compact) {
        margin-bottom: ${Math.max(0, base.top + topAdjustment)}px !important;
      }
      .resume-paper[data-layout] [data-title-spacing-custom] > :last-child {
        margin-bottom: 0 !important;
      }
    `}
    ${bottomAdjustment === 0 ? '' : `
      .resume-paper[data-layout] [data-page-section] .section-header {
        margin-bottom: ${Math.max(0, base.bottom + bottomAdjustment)}px !important;
      }
    `}
  `;
}
