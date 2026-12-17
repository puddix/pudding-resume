import { describe, expect, it } from 'vitest';
import { templateListPath } from './templateCategoryNavigation';

describe('template category navigation', () => {
  it('omits the first page for categories', () => {
    expect(templateListPath(1, 'frontend')).toBe('/templates/category/frontend');
    expect(templateListPath(3, 'frontend')).toBe('/templates/category/frontend/page/3');
  });

  it('omits the default category from the URL', () => {
    expect(templateListPath(1)).toBe('/templates');
    expect(templateListPath(2)).toBe('/templates/page/2');
  });
});
