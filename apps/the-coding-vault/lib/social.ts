import type { PageCopy } from '@bubbles/social-cards/metadata';
import type { Language } from '@bubbles/ui/lib/languages';

import { socialMetadata } from '@bubbles/social-cards/metadata';
import { localPath } from '@bubbles/ui/lib/languages';

import { copy as messages } from '@/i18n/copy';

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

export function translatedPage(page: typeof home, language: Language) {
  const { label } = messages[language];
  return { title: label(page.title), description: label(page.description) };
}

/** Page and card use the same public fields, even in the legacy reader. */
export function articleCopy(
  entry: {
    published?: boolean;
    title: string;
    description?: string | null;
  } | null,
  language: Language = 'de'
): PageCopy | null {
  if (!entry?.published) return null;
  return {
    title: entry.title,
    description:
      entry.description?.trim() ||
      messages[language].t('Ein Beitrag in The Coding Vault.'),
  };
}

export function articlePath(segments: string[]) {
  return `/vault/${segments.map(encodeURIComponent).join('/')}` as const;
}

export function vaultMetadata(
  source: PageCopy,
  slug?: string[],
  language: Language = 'de'
) {
  const article = Boolean(slug?.length);
  const copy = article ? source : translatedPage(source, language);
  const path = slug?.length ? articlePath(slug) : slug ? '/vault' : '/';
  const metadata = socialMetadata({
    name: brand.name,
    language,
    copy,
    path: localPath(language, path),
    article,
  });
  return {
    ...metadata,
    alternates: {
      ...(slug === undefined && {
        types: { 'text/markdown': localPath(language, '/index.md') },
      }),
      canonical: localPath(language, path),
      languages: { de: localPath('de', path), en: localPath('en', path) },
    },
    title: slug === undefined ? brand.name : copy.title + ' | ' + brand.name,
  };
}
