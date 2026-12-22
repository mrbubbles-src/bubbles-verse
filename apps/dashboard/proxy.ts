import type { NextRequest } from 'next/server';

import { getDashboardLoginResponse } from '@/lib/supabase/proxy';

import { NextResponse } from 'next/server';

import { getOptimisticSupabaseSession } from '@bubbles/supabase-access/auth';

/**
 * Applies optimistic auth redirects before dashboard routes render.
 *
 * Protected pages use a cookie-presence check before their server-side access
 * gate. On the login page, only a verified user is redirected home.
 *
 * @param request Incoming dashboard request.
 * @returns A redirect response when the route/session combination is invalid.
 */
export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const { hasSession, response } = getOptimisticSupabaseSession(request);

  if (pathname === '/login' && hasSession) {
    return getDashboardLoginResponse(request);
  }

  if (!hasSession && pathname !== '/login') {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return response;
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/account',
    '/profile',
    '/website/project-texts',
    '/vault',
    '/vault/categories',
    '/vault/entries',
    '/vault/entries/new',
    '/vault/entries/:id',
    '/vault/preview/new',
    '/vault/preview/:id',
  ],
};
