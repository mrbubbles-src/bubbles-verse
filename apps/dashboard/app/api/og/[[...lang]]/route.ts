import type { Language } from '@bubbles/ui/lib/languages';

import { brand, dashboard } from '@/lib/social';

import { cacheLife } from 'next/cache';

import { appCard, publicPng } from '@bubbles/social-cards/render';
import { isLanguage } from '@bubbles/ui/lib/languages';

import { copy } from '@/i18n/copy';

export function generateStaticParams() {
  return [{ lang: [] }, { lang: ['de'] }, { lang: ['en'] }];
}

async function dashboardPng(language: Language) {
  'use cache';
  cacheLife('max');
  return (
    await appCard(brand, {
      ...dashboard,
      description: copy[language].t(dashboard.description),
    })
  ).arrayBuffer();
}

/** Orbit is public. The dashboard and its saved content stay behind the sign-in check. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ lang?: string[] }> }
) {
  const { lang = [] } = await params;
  const [language = 'de'] = lang;
  if (lang.length > 1 || !isLanguage(language))
    return new Response(null, { status: 404 });
  return publicPng(await dashboardPng(language));
}
