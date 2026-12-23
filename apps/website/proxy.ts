import type { Language } from '@/data/languages';
import type { NextRequest } from 'next/server';

import { NextResponse } from 'next/server';

import { isLegalApp } from '@bubbles/footer/legal';
import Negotiator from 'negotiator';

import {
  documentHeaders,
  indexLink,
  missingMarkdown,
  requestedDocument,
  varyDocument,
} from '@/data/documents';
import {
  defaultLanguage,
  isLanguage,
  languages,
  legalPageFor,
  paths,
} from '@/data/languages';

/** Respect language priorities only at the bare entry point. Explicit URLs always win. */
function preferredLanguage(request: NextRequest) {
  const preferred = new Negotiator({
    headers: {
      'accept-language': request.headers.get('accept-language') ?? '',
    },
  }).language(languages);
  return isLanguage(preferred) ? preferred : defaultLanguage;
}

/** Only rewrite allowlisted profiles. Never forward a query to the public content source. */
function asMarkdown(request: NextRequest, language: Language) {
  const target = request.nextUrl.clone();
  target.pathname = '/markdown/' + language;
  target.search = '';
  return NextResponse.rewrite(target, { headers: documentHeaders });
}

/** Negotiate profile documents and return real errors before Next starts streaming a page. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const format = requestedDocument(request);
  if (format === 'transport' || pathname.startsWith('/markdown/'))
    return NextResponse.next();

  if (pathname.endsWith('.md')) {
    if (pathname === '/index.md') return asMarkdown(request, defaultLanguage);
    const language = languages.find(
      (lang) => pathname === paths[lang].home + '.md'
    );
    return language ? asMarkdown(request, language) : missingMarkdown();
  }

  const root = pathname === '/';
  const language = root ? preferredLanguage(request) : pathname.slice(1);
  if (isLanguage(language)) {
    if (format === 'markdown') return asMarkdown(request, language);
    if (format === 'unsupported') {
      return new NextResponse('Available formats: text/html, text/markdown', {
        status: 406,
        headers: {
          'Cache-Control': 'no-store',
          Vary: varyDocument,
          Link: indexLink,
        },
      });
    }
    if (root) {
      const target = request.nextUrl.clone();
      target.pathname = paths[language].home;
      return NextResponse.redirect(target, {
        status: 307,
        headers: {
          Vary: 'Accept-Language, Accept',
          'Cache-Control': 'private, no-store',
          Link: indexLink,
        },
      });
    }
    return NextResponse.next({
      headers: {
        ...documentHeaders,
        Link: indexLink,
        'Content-Language': language,
      },
    });
  }

  const [, lang, slug, more, ...tail] = pathname.split('/');
  if (isLanguage(lang) && slug && more) {
    if (
      !tail.length &&
      legalPageFor(lang, slug) === 'privacy' &&
      isLegalApp(more)
    )
      return NextResponse.next();
    if (legalPageFor(lang, slug) && format !== 'markdown') {
      return NextResponse.rewrite(new URL('/404', request.url), {
        status: 404,
        headers: documentHeaders,
      });
    }
  }
  if (isLanguage(lang) && slug && !more) {
    // Legal drafts keep a single HTML source and no separate machine-readable copy.
    if (
      process.env.NODE_ENV === 'development' &&
      slug === 'empty-preview' &&
      format !== 'markdown'
    )
      return NextResponse.next();
    if (legalPageFor(lang, slug)) return NextResponse.next();
    if (format !== 'markdown')
      return NextResponse.rewrite(new URL('/404', request.url), {
        status: 404,
        headers: documentHeaders,
      });
  }
  return format === 'markdown'
    ? missingMarkdown()
    : NextResponse.next({ headers: documentHeaders });
}

export const config = {
  matcher: [
    '/((?!api(?:/|$)|_next(?:/|$)|images(?:/|$)|.*\\.[^/]+$).*)',
    '/((?!api/|_next/|images/).+\\.md)',
  ],
};
