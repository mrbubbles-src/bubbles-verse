'use client';

import type { Language } from '@bubbles/ui/lib/languages';

import { useLanguage } from '@bubbles/ui/components/language-provider';

import { editorCopy } from './copy';

export function useCopy(fallback: Language = 'en') {
  return editorCopy[useLanguage(fallback)];
}
