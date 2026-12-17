export function templateListPath(page: number, slug?: string) {
  const base = slug ? `/templates/category/${encodeURIComponent(slug)}` : '/templates';
  return page > 1 ? `${base}/page/${page}` : base;
}

export function legacyCategorySlug(categories: { name: string; aliases?: string[]; slug: string }[], name: string) {
  return categories.find((category) => category.name === name || category.aliases?.includes(name))?.slug;
}
