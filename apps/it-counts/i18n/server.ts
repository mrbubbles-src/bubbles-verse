import 'server-only';

import { lang } from 'next/root-params';

import { routeLanguage } from '@bubbles/ui/lib/language-routing';

import { copy } from './copy';

export async function getCopy() {
  return copy[routeLanguage(await lang())];
}
