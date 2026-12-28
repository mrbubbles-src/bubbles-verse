'use client';

import type { ReactNode } from 'react';

import {
  createContext,
  startTransition,
  useContext,
  useTransition,
} from 'react';

import type { Language } from '../lib/languages';

const CurrentLanguage = createContext<Language | null>(null);
const LanguageNavigation = createContext<ReturnType<typeof useTransition>>([
  false,
  startTransition,
]);

export function LanguageProvider({
  language,
  children,
}: {
  language: Language;
  children: ReactNode;
}) {
  const navigation = useTransition();
  return (
    <CurrentLanguage.Provider value={language}>
      <LanguageNavigation.Provider value={navigation}>
        {children}
      </LanguageNavigation.Provider>
    </CurrentLanguage.Provider>
  );
}

export function useLanguage(fallback: Language = 'en') {
  return useContext(CurrentLanguage) ?? fallback;
}

/** Coordinate the language link and any neighbouring hints that are still closing. */
export function useLanguageTransition() {
  return useContext(LanguageNavigation);
}
