'use client';

import { useLanguage } from '@bubbles/ui/components/language-provider';

import { copy } from './copy';

export function useCopy() {
  return copy[useLanguage('de')];
}
