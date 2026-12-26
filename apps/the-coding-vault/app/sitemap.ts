import { getCachedCategories } from '@/lib/cache';
import { getVaultMetadataBase } from '@/lib/metadata';

import { isPreview, localizedSitemap } from '@bubbles/ui/lib/sitemap';

// Match the request-scoped publication check used by the sidebar, including withdrawals.
export const dynamic = 'force-dynamic';

export default async function sitemap() {
  if (isPreview()) return [];
  const paths = new Set(['/', '/vault']);
  for (const category of await getCachedCategories()) {
    for (const { published, slug } of category.vaultEntries ?? []) {
      if (!published || !slug || slug.length > 240) continue;
      const parts = slug.split('/');
      if (parts.some((part) => !part || part === '.' || part === '..'))
        continue;
      paths.add('/vault/' + parts.map(encodeURIComponent).join('/'));
    }
  }
  return localizedSitemap(getVaultMetadataBase(), paths);
}
