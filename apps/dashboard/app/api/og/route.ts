import { brand, dashboard } from '@/lib/social';

import { cacheLife } from 'next/cache';

import { appCard, publicPng } from '@bubbles/social-cards/render';

async function dashboardPng() {
  'use cache';
  cacheLife('max');
  return (await appCard(brand, dashboard)).arrayBuffer();
}

/** Orbit is public. The dashboard and its saved content stay behind the sign-in check. */
export async function GET() {
  return publicPng(await dashboardPng());
}
