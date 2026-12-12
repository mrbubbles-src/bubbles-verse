import type { Metadata } from 'next';

import { profile, profileTitle } from '@/data/profile';

export const languages = ['de', 'en'] as const;
export type Language = (typeof languages)[number];
export const defaultLanguage: Language = 'de';

/** Narrows untrusted URL segments and negotiated language tags to supported dictionaries. */
export function isLanguage(value: string | undefined): value is Language {
  return languages.some((language) => language === value);
}

/** Explicit locale paths always take priority over browser preferences. */
export const paths = {
  de: { home: '/de', imprint: '/de/impressum', privacy: '/de/datenschutz' },
  en: { home: '/en', imprint: '/en/legal-notice', privacy: '/en/privacy' },
} as const;

export type SitePage = keyof typeof paths.de;
export const legalPages = ['imprint', 'privacy'] as const;

/** Match only the legal slug belonging to this language. */
export function legalPageFor(language: Language, slug: string) {
  return legalPages.find(
    (page) => paths[language][page] === `/${language}/${slug}`
  );
}

/** Pairs equivalent pages in both languages and keeps the legal drafts out of search. */
export function pageMetadata(
  language: Language,
  page: SitePage,
  titles: Record<Exclude<SitePage, 'home'>, string>
): Metadata {
  return {
    ...(page === 'home'
      ? { title: profileTitle }
      : {
          title: `${titles[page]} · ${profile.name}`,
          robots: { index: false },
        }),
    alternates: {
      canonical: paths[language][page],
      languages: {
        de: paths.de[page],
        en: paths.en[page],
        'x-default': page === 'home' ? '/' : paths[defaultLanguage][page],
      },
    },
  };
}
