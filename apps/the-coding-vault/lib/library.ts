import type { ICategories } from '@/types/types';

import { articlePath } from './social';

// Next 16.5 encodes catch-all page params. Metadata and image handlers already receive decoded values.
export function articlePageSlug(segments: string[]) {
  try {
    const parts = segments.map(decodeURIComponent);
    if (
      parts.some(
        (part) => !part || part.includes('/') || part === '.' || part === '..'
      )
    )
      return null;
    return parts.join('/');
  } catch {
    return null;
  }
}

/** Match sidebar order and omit empty categories and unusable paths. */
export function libraryGroups(categories: ICategories[]) {
  return categories.flatMap(({ id, name, vaultEntries }) => {
    const posts = (vaultEntries ?? []).flatMap(({ slug, title, published }) => {
      if (!published || !slug || slug.length > 240) return [];
      const segments = slug.split('/');
      if (segments.some((part) => !part || part === '.' || part === '..'))
        return [];
      return [{ url: articlePath(segments), title }];
    });
    return posts.length ? [{ id, name, posts }] : [];
  });
}
