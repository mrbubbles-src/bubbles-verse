import type { NextRequest } from 'next/server';

import { NextResponse } from 'next/server';

import Negotiator from 'negotiator';

import {
  defaultLanguage,
  isLanguage,
  languages,
  legalPageFor,
  paths,
} from '@/data/languages';

/** Negotiate the bare root and reject mismatched legal slugs before Next streams a 200. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname !== '/') {
    const [, language, slug] = pathname.split('/');
    if (isLanguage(language) && slug && !legalPageFor(language, slug)) {
      return NextResponse.rewrite(new URL('/404', request.url), {
        status: 404,
      });
    }
    return NextResponse.next();
  }

  const preferred = new Negotiator({
    headers: {
      'accept-language': request.headers.get('accept-language') ?? '',
    },
  }).language(languages);
  const language = isLanguage(preferred) ? preferred : defaultLanguage;
  const target = request.nextUrl.clone();
  target.pathname = paths[language].home;

  return NextResponse.redirect(target, {
    status: 307,
    headers: { Vary: 'Accept-Language', 'Cache-Control': 'private, no-store' },
  });
}

export const config = { matcher: ['/', '/:lang(de|en)/:slug'] };
