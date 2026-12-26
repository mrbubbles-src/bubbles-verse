import { getCachedCategories } from '@/lib/cache';
import { libraryGroups } from '@/lib/library';
import { getVaultMetadataBase } from '@/lib/metadata';

import { isPreview, localizedSitemap } from '@bubbles/ui/lib/sitemap';

// Match the request-scoped publication check used by the sidebar, including withdrawals.
export const dynamic = 'force-dynamic';

export default async function sitemap() {
  if (isPreview()) return [];
  const paths = new Set(['/', '/vault']);
  for (const { posts } of libraryGroups(await getCachedCategories())) {
    for (const post of posts) paths.add(post.url);
  }
  return localizedSitemap(getVaultMetadataBase(), paths);
}
