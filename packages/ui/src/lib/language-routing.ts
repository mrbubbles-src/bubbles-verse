import type { NextRequest } from 'next/server';

import { notFound } from 'next/navigation';
import { NextResponse } from 'next/server';

import Negotiator from 'negotiator';

import { isLanguage, localPath } from './languages';

export function routeLanguage(value: string) {
  if (!isLanguage(value)) notFound();
  return value;
}

/** Use only on unprefixed page matches. Keep the query and never cache a visitor's language publicly. */
export function redirectToLanguage(request: NextRequest) {
  const target = request.nextUrl.clone();
  const preferred = new Negotiator({
    headers: {
      'accept-language': request.headers.get('accept-language') ?? '',
    },
  }).language(['de', 'en']);
  target.pathname = localPath(
    isLanguage(preferred) ? preferred : 'de',
    target.pathname
  );
  return NextResponse.redirect(target, {
    status: 307,
    headers: { 'Cache-Control': 'private, no-store', Vary: 'Accept-Language' },
  });
}
