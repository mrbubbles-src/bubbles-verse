import 'server-only';

import type { Language } from '@/data/languages';

import { notFound } from 'next/navigation';

import type german from './de.json';
import { isLanguage } from '@/data/languages';

export type Dictionary = typeof german;

/** Rejects unsupported language segments before selecting a dictionary or loading content. */
export function routeLanguage(lang: string): Language {
  if (!isLanguage(lang)) notFound();
  return lang;
}

const dictionaries = {
  de: () => import('./de.json').then((module) => module.default),
  en: () => import('./en.json').then((module) => module.default),
} satisfies Record<Language, () => Promise<Dictionary>>;

/** Loads static UI copy for a validated route. Only selected strings reach client components. */
export function getDictionary(language: Language): Promise<Dictionary> {
  return dictionaries[language]();
}
