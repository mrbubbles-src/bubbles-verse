import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';

import {
  isLanguage,
  languageParams,
  localPath,
} from '@bubbles/ui/lib/languages';

/** Server actions cannot use next/root-params. Prefix a fixed, app-owned path only. */
export async function dashboardDestination(path: string) {
  const language = (await headers()).get('x-bv-dashboard-language');
  if (!isLanguage(language)) return path;
  return path === '/auth/logout'
    ? path + '?lang=' + language
    : localPath(language, path);
}

/** Both routes share the same source records. */
export function revalidateDashboardPath(path: `/${string}`) {
  for (const { lang } of languageParams) revalidatePath(localPath(lang, path));
}
