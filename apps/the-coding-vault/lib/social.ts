import type { PageCopy } from '@bubbles/social-cards/metadata';

import { socialMetadata } from '@bubbles/social-cards/metadata';

export const brand = {
  name: 'The Coding Vault',
  host: 'thecodingvault.mrbubbles-src.dev',
  accent: '#d3b9ff',
  glow: '#513c77',
};

export const home = {
  title: brand.name,
  description: 'Ein Ort für alle deine Coding-Fragen!',
};

export const library = {
  title: 'Alle Beiträge',
  description: 'Notizen und Beispiele aus der Webentwicklung.',
};

/** Page and card use the same public fields, even in the legacy reader. */
export function articleCopy(
  entry: {
    published?: boolean;
    title: string;
    description?: string | null;
  } | null
): PageCopy | null {
  if (!entry?.published) return null;
  return {
    title: entry.title,
    description: entry.description || 'Ein Beitrag in The Coding Vault.',
  };
}

export function vaultMetadata(copy: PageCopy, slug?: string[]) {
  const article = Boolean(slug?.length);
  const path = slug?.length
    ? (`/vault/${slug.map(encodeURIComponent).join('/')}` as const)
    : slug
      ? '/vault'
      : '/';
  const metadata = socialMetadata({
    name: brand.name,
    language: 'de',
    copy,
    path,
    article,
  });
  return {
    ...metadata,
    title: slug === undefined ? brand.name : copy.title + ' | ' + brand.name,
  };
}
