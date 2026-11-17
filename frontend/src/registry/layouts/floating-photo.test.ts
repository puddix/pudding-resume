import { describe,expect,it } from 'vitest';
import { layoutRegistry } from '.';

const specializedLayouts = [
  'left-sidebar-two-column',
  'azure-sidebar',
  'centerline',
  'classic-horizontal',
  'blueprint-icons',
  'monochrome-rings',
  'teal-ribbon-wave',
  'blue-banner-icons',
] as const;

describe('floating portrait layout support', () => {
  it('enables floating portraits for every registered layout', () => {
    for (const layout of Object.values(layoutRegistry)) {
      expect(layout.supportsFloatingPhoto, layout.id).toBe(true);
    }
  });

  it.each(specializedLayouts)('%s preserves theme-specific floating portrait visuals', (layoutId) => {
    expect(layoutRegistry[layoutId].css).toContain('[data-floating-personal-photo="true"]');
  });

  it.each([
    'centerline',
    'classic-horizontal',
    'blueprint-icons',
    'monochrome-rings',
    'teal-ribbon-wave',
    'blue-banner-icons',
  ])('%s removes or reduces flow reservations in floating mode', (layoutId) => {
    expect(layoutRegistry[layoutId].css).toContain('[data-floating-photo="true"]');
  });
});
