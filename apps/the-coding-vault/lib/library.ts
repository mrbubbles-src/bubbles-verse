import type { ICategories } from '@/types/types';
import type { CategoryIconKey } from '@bubbles/ui/lib/category-icons';

import { categoryIconKey } from '@bubbles/ui/lib/category-icons';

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
      if (published !== true || !slug || slug.length > 240) return [];
      const segments = slug.split('/');
      if (segments.some((part) => !part || part === '.' || part === '..'))
        return [];
      return [{ url: articlePath(segments), title }];
    });
    return posts.length ? [{ id, name, posts }] : [];
  });
}

type LibraryGroup = ReturnType<typeof libraryGroups>[number];
type LibrarySection = {
  id: string;
  name: string;
  icon: CategoryIconKey;
  posts: LibraryGroup['posts'];
  groups: LibraryGroup[];
};

// A parent without its own public post can be hidden by the reader policy.
// Only derive its label from a published, well-formed parent/child/post URL.
function publicParentSlug(group: LibraryGroup, childSlug: string) {
  for (const { url } of group.posts) {
    const parts = url.slice('/vault/'.length).split('/');
    if (parts.length !== 3 || parts[1] !== encodeURIComponent(childSlug))
      continue;
    const slug = articlePageSlug([parts[0]!]);
    if (slug) return slug;
  }
}

export function librarySections(categories: ICategories[]) {
  const groups = libraryGroups(categories);
  const byId = new Map(categories.map((category) => [category.id, category]));
  const sections = new Map<string, LibrarySection>();
  for (const group of groups) {
    const category = byId.get(group.id)!;
    const parentId = category.parentId;
    const id = parentId ?? group.id;
    let section = sections.get(id);
    if (!section) {
      section = {
        id,
        name: category.parent?.name ?? '',
        icon: category.parent?.icon ?? 'folder',
        posts: [],
        groups: [],
      };
      sections.set(id, section);
    }
    if (!parentId) {
      section.name = group.name;
      section.icon = categoryIconKey(category.iconKey, category.slug);
      section.posts = group.posts;
    } else {
      if (!section.name) {
        const slug = publicParentSlug(group, category.slug);
        if (slug) {
          section.name = slug
            .replace(/-+/g, ' ')
            .replace(/(^| )\p{L}/gu, (letter) => letter.toUpperCase());
          section.icon = categoryIconKey(null, slug);
        }
      }
      section.groups.push(group);
    }
  }
  return [...sections.values()];
}
