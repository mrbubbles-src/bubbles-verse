import 'server-only';

import type { Language } from '@/data/languages';

import { notFound } from 'next/navigation';

import { footerLabels } from '@bubbles/footer/legal';
import { defaultHomeTexts } from '@bubbles/website-content/home-copy';

import type german from './de.json';
import { isLanguage } from '@/data/languages';

export type Dictionary = Awaited<ReturnType<typeof getDictionary>>;

/** Rejects unsupported language segments before selecting a dictionary or loading content. */
export function routeLanguage(lang: string): Language {
  if (!isLanguage(lang)) notFound();
  return lang;
}

const dictionaries = {
  de: () => import('./de.json').then((module) => module.default),
  en: () => import('./en.json').then((module) => module.default),
} satisfies Record<Language, () => Promise<typeof german>>;

/** Loads static UI copy for a validated route. Only selected strings reach client components. */
export async function getDictionary(language: Language) {
  const ui = await dictionaries[language]();
  const { greeting, hero, family, city, country } = defaultHomeTexts[language];
  return {
    ...ui,
    footer: { ...footerLabels[language], ...ui.footer },
    intro: { ...ui.intro, greeting, text: hero, city, country },
    mascots: { ...ui.mascots, intro: family },
  };
}
