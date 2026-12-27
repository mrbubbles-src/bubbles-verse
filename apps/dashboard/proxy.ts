import type { NextRequest } from 'next/server';

import { updateDashboardSession } from '@/lib/supabase/proxy';

import { NextResponse } from 'next/server';

import { getOptimisticSupabaseSession } from '@bubbles/supabase-access/auth';
import { redirectToLanguage } from '@bubbles/ui/lib/language-routing';
import {
  isLanguage,
  localPath,
  withoutLanguage,
} from '@bubbles/ui/lib/languages';

/**
 * Refreshes Supabase cookies before rendering pages. Server authorization
 * remains mandatory, even when the proxy sees a session cookie.
 *
 * @param request Incoming dashboard request.
 * @returns A redirect response when the route/session combination is invalid.
 */
export function proxy(request: NextRequest) {
  const language = request.nextUrl.pathname.split('/')[1];
  if (!isLanguage(language)) return redirectToLanguage(request);
  const pathname = withoutLanguage(request.nextUrl.pathname);
  // Only for localized redirects in server actions. Never an identity or permission.
  request.headers.set('x-bv-dashboard-language', language);
  const { hasSession, response } = getOptimisticSupabaseSession(request);

  if (hasSession) {
    return updateDashboardSession(request);
  }

  if (pathname !== '/login') {
    return NextResponse.redirect(
      new URL(localPath(language, '/login'), request.url),
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  return response;
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/account',
    '/ai-usage',
    '/profile',
    '/website/texts',
    '/website/project-texts',
    '/website/career',
    '/website/mascots',
    '/vault',
    '/vault/categories',
    '/vault/drafts',
    '/vault/entries',
    '/vault/entries/new',
    '/vault/entries/:id',
    '/vault/preview/new',
    '/vault/preview/:id',
    '/:lang(de|en)/:path*',
  ],
};
