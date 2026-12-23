'use client';

import type { ReactNode } from 'react';

import { createContext, useContext } from 'react';

import type { Language } from '../lib/languages';

const CurrentLanguage = createContext<Language | null>(null);

export function LanguageProvider({
  language,
  children,
}: {
  language: Language;
  children: ReactNode;
}) {
  return (
    <CurrentLanguage.Provider value={language}>
      {children}
    </CurrentLanguage.Provider>
  );
}

export function useLanguage(fallback: Language = 'en') {
  return useContext(CurrentLanguage) ?? fallback;
}
