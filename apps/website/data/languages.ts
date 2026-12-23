import type { Metadata } from 'next';

import { legalPaths } from '@bubbles/footer/legal';
import { previewImage } from '@bubbles/social-cards/metadata';

import { profile, profileTitle, siteUrl } from '@/data/profile';

export const languages = ['de', 'en'] as const;
export type Language = (typeof languages)[number];
export const defaultLanguage: Language = 'de';

/** Narrows untrusted URL segments and negotiated language tags to supported dictionaries. */
export function isLanguage(value: string | undefined): value is Language {
  return languages.some((language) => language === value);
}

/** Explicit locale paths always take priority over browser preferences. */
export const paths = {
  de: { home: '/de', ...legalPaths.de },
  en: { home: '/en', ...legalPaths.en },
} as const;

export type SitePage = keyof typeof paths.de;
export const legalPages = ['imprint', 'privacy'] as const;

/** Match only the legal slug belonging to this language. */
export function legalPageFor(language: Language, slug: string) {
  return legalPages.find(
    (page) => paths[language][page] === `/${language}/${slug}`
  );
}

export function profileImage(language: Language) {
  return previewImage(siteUrl(`/api/og/${language}`), profileTitle);
}

/** Legal documents share the profile picture, never a contact block or phone number. */
export function noticeMetadata(
  language: Language,
  title: string,
  url: string
): Metadata {
  const shared = { title, images: [profileImage(language)] };
  return {
    title,
    description: title,
    robots: { index: false },
    openGraph: {
      ...shared,
      url,
      type: 'website',
      siteName: profile.alias,
      locale: language === 'de' ? 'de_DE' : 'en_GB',
    },
    twitter: { ...shared, card: 'summary_large_image' },
  };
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
      : noticeMetadata(
          language,
          `${titles[page]} · ${profile.name}`,
          paths[language][page]
        )),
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
