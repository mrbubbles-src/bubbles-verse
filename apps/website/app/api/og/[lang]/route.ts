import type { Language } from '@/data/languages';

import { cacheLife } from 'next/cache';

import { profileCard, publicPng } from '@bubbles/social-cards/render';

import { isLanguage, languages } from '@/data/languages';

export function generateStaticParams() {
  return languages.map((lang) => ({ lang }));
}

async function profilePng(language: Language) {
  'use cache';
  cacheLife('max');
  return (await profileCard(language)).arrayBuffer();
}

/** Use the same public portrait in shared links regardless of drafts and query strings. */
export async function GET(
  _request: Request,
  { params }: RouteContext<'/api/og/[lang]'>
) {
  const { lang } = await params;
  if (!isLanguage(lang)) return new Response(null, { status: 404 });
  return publicPng(await profilePng(lang));
}
