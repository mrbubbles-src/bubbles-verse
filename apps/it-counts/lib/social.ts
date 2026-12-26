import type { Language } from '@bubbles/ui/lib/languages';

import { localizedPages, socialMetadata } from '@bubbles/social-cards/metadata';

import { copy } from '@/i18n/copy';

export const brand = {
  name: 'It Counts',
  host: 'it-counts.mrbubbles-src.dev',
  accent: '#a6e3c2',
  glow: '#2b5258',
};

/** The only public copy available to link crawlers. It never uses local app data. */
export const pages = {
  '': {
    title: 'It Counts',
    description:
      'Track your movement and watch your level grow — one walk at a time.',
    caption: 'Even a short walk counts. Log it and watch your level grow.',
  },
  about: {
    title: 'About',
    description: 'How movement turns into XP and how levels work.',
  },
  history: {
    title: 'Activity History',
    description: 'Look back at your movement, one week at a time.',
  },
  'level-up': {
    title: 'Level Up',
    description: 'Celebrate the small steps that got you here.',
  },
  log: {
    title: 'Log Activity',
    description: 'Add a walk or workout to your day.',
  },
};

export const catalog = localizedPages(pages, copy.de.label);

export function metadataFor(
  key: keyof typeof pages,
  language: Language = 'en'
) {
  const { href } = copy[language];
  return {
    ...socialMetadata({
      name: brand.name,
      language,
      copy: catalog[language][key],
      path: href(key ? '/' + key : '/'),
    }),
    alternates: {
      ...(key === '' && { types: { 'text/markdown': href('/index.md') } }),
      canonical: href(key ? '/' + key : '/'),
      languages: {
        de: copy.de.href(key ? '/' + key : '/'),
        en: copy.en.href(key ? '/' + key : '/'),
      },
    },
  };
}
