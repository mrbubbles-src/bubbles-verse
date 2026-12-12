import 'server-only';

import type { Language } from '@/data/languages';
import type { Dictionary } from '@/i18n/dictionaries';
import type { Metadata } from 'next';

import { pageMetadata, paths } from '@/data/languages';
import { profile, profileTitle, siteUrl } from '@/data/profile';

/** Opt in only at release. A preview must stay out of search even with inherited settings. */
export function indexingEnabled() {
  return (
    process.env.NODE_ENV === 'production' &&
    process.env.WEBSITE_INDEXING_ENABLED === 'true' &&
    (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production') &&
    (!process.env.CONTEXT || process.env.CONTEXT === 'production')
  );
}

/** Pairs localized social cards with each profile's HTML and Markdown addresses. */
export function profileMetadata(
  language: Language,
  dictionary: Dictionary
): Metadata {
  const { description, footer } = dictionary;
  const metadata = pageMetadata(language, 'home', footer);
  const home = paths[language].home;
  const images = [
    {
      url: siteUrl('/web-app-manifest-512x512.png'),
      width: 512,
      height: 512,
      alt: profile.alias,
    },
  ];
  return {
    ...metadata,
    robots: { index: indexingEnabled(), follow: true },
    alternates: {
      ...metadata.alternates,
      types: { 'text/markdown': home + '.md' },
    },
    other: { 'is-agentic-site-type': 'content' },
    openGraph: {
      type: 'profile',
      username: profile.alias,
      url: siteUrl(home),
      title: profileTitle,
      siteName: profile.alias,
      locale: language === 'de' ? 'de_DE' : 'en_GB',
      alternateLocale: language === 'de' ? 'en_GB' : 'de_DE',
      description,
      images,
    },
    twitter: { card: 'summary', title: profileTitle, description, images },
  };
}

/** Keep both language variants tied to one person. Escape script delimiters before embedding. */
export function profileJsonLd(language: Language, description: string) {
  const url = siteUrl(paths[language].home);
  const page = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    '@id': url + '#profile',
    url,
    name: profileTitle,
    description,
    inLanguage: language,
    mainEntity: {
      '@type': 'Person',
      '@id': siteUrl('/#manuel'),
      name: profile.name,
      alternateName: profile.alias,
      image: siteUrl(profile.portrait),
      url: siteUrl('/'),
      sameAs: [profile.github, profile.linkedin],
    },
    isPartOf: {
      '@type': 'WebSite',
      '@id': siteUrl('/#website'),
      name: profile.alias,
      url: siteUrl('/'),
    },
  };
  return JSON.stringify(page)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
}
