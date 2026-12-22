import { cache } from 'react';

/** Request-local caching avoids retaining a withdrawn article across visitors. */
export const getCachedCategories = cache(async () => {
  const { getCategories } = await import('./db');
  const categories = await getCategories();
  return categories.map((category) => ({
    ...category,
    vaultEntries: category.vaultEntries?.filter((entry) => entry.published),
  }));
});
