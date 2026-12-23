import type { Metadata } from 'next';

export const cardSize = { width: 1200, height: 630 } as const;

export interface PageCopy {
  title: string;
  description: string;
  caption?: string;
}

export function previewImage(url: string, alt: string) {
  return { url, ...cardSize, alt, type: 'image/png' } as const;
}

/** Keep the page title, the crawler image and its text alternative in sync. */
export function socialMetadata({
  name,
  copy,
  path = '/',
  language = 'en',
  article = false,
}: {
  name: string;
  copy: PageCopy;
  path?: `/${string}`;
  language?: 'de' | 'en';
  article?: boolean;
}): Metadata {
  const title = copy.title === name ? name : copy.title + ' · ' + name;
  const images = [
    previewImage(path === '/' ? '/api/og' : '/api/og' + path, title),
  ];
  const shared = { title, description: copy.description, images };
  return {
    title: copy.title,
    description: copy.description,
    openGraph: {
      ...shared,
      url: path,
      siteName: name,
      type: article ? 'article' : 'website',
      locale: language === 'de' ? 'de_DE' : 'en_GB',
    },
    twitter: {
      ...shared,
      card: 'summary_large_image',
      creator: '@_MstrBubbles',
    },
  };
}

/** A subpage must be registered. Never use free-form query strings in a public image. */
export function selectPage<T extends Record<string, PageCopy>>(
  pages: T,
  segments?: string[]
) {
  if (segments && segments.length > 1) return null;
  const key = segments?.[0] ?? '';
  return Object.hasOwn(pages, key) ? (pages[key] ?? null) : null;
}

export function pageParams(pages: Record<string, PageCopy>) {
  return Object.keys(pages).map((key) => ({ page: key ? [key] : [] }));
}

/** Localize public app copy only. User data is never part of these dictionaries. */
export function localizedPages<T extends Record<string, PageCopy>>(
  pages: T,
  label: (text: string) => string
) {
  const de = Object.fromEntries(
    Object.entries(pages).map(([key, page]) => [
      key,
      {
        title: label(page.title),
        description: label(page.description),
        ...(page.caption ? { caption: label(page.caption) } : {}),
      },
    ])
  ) as Record<keyof T, PageCopy>;
  return { en: pages, de };
}

/** Keep existing unprefixed English image URLs working too. */
export function localizedPageParams(pages: Record<string, PageCopy>) {
  return pageParams(pages).flatMap(({ page }) => [
    { page },
    { page: ['de', ...page] },
    { page: ['en', ...page] },
  ]);
}

export function selectLocalizedPage(
  catalog: Record<'de' | 'en', Record<string, PageCopy>>,
  segments: string[] = []
) {
  const first = segments[0];
  return first === 'de' || first === 'en'
    ? selectPage(catalog[first], segments.slice(1))
    : selectPage(catalog.en, segments);
}
