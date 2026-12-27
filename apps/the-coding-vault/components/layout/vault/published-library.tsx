import { getCachedCategories } from '@/lib/cache';
import { librarySections } from '@/lib/library';

import { cache } from 'react';

import { CategoryIcon } from '@bubbles/ui/components/category-icon';

// The index and the sidebar share one public snapshot per server render.
// Render icons here to keep the picker and its icon set out of the client.
export const getPublishedLibrary = cache(async () =>
  librarySections(await getCachedCategories()).map(({ icon, ...section }) => ({
    ...section,
    icon: <CategoryIcon name={icon} />,
  }))
);

export type PublishedLibrary = Awaited<ReturnType<typeof getPublishedLibrary>>;
