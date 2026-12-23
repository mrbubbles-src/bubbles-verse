'use client';

import { useLanguage } from '@bubbles/ui/components/language-provider';
import { createCopy } from '@bubbles/ui/lib/languages';

import messages from './en.json';

const copy = createCopy('de', messages);
export function useCopy() {
  return copy[useLanguage('de')];
}
