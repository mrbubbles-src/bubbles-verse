import { cache } from 'react';

/** Request-local caching avoids retaining a withdrawn article across visitors. */
export const getCachedCategories = cache(async () => {
  const { getCategories } = await import('./db');
  const categories = await getCategories();
  return categories.flatMap((category) => {
    const vaultEntries = category.vaultEntries?.filter(
      (entry) => entry.published === true
    );
    return vaultEntries?.length ? [{ ...category, vaultEntries }] : [];
  });
});
