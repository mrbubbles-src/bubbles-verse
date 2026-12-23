import type { NextRequest } from 'next/server';

import { updateDashboardSession } from '@/lib/supabase/proxy';

import { NextResponse } from 'next/server';

import { getOptimisticSupabaseSession } from '@bubbles/supabase-access/auth';

/**
 * Refreshes Supabase cookies before rendering pages. Server authorization
 * remains mandatory, even when the proxy sees a session cookie.
 *
 * @param request Incoming dashboard request.
 * @returns A redirect response when the route/session combination is invalid.
 */
export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const { hasSession, response } = getOptimisticSupabaseSession(request);

  if (hasSession) {
    return updateDashboardSession(request);
  }

  if (pathname !== '/login') {
    return NextResponse.redirect(new URL('/login', request.url));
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
    '/vault/entries',
    '/vault/entries/new',
    '/vault/entries/:id',
    '/vault/preview/new',
    '/vault/preview/:id',
  ],
};
