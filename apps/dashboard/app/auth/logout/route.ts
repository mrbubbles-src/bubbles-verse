import { getPublicDashboardEnv } from '@/lib/env';
import { createDashboardServerSupabaseClient } from '@/lib/supabase/server';

import { NextRequest, NextResponse } from 'next/server';

/**
 * Resolves the requested path against the configured dashboard and returns the
 * exact URL used for the redirect, or the login URL for an invalid destination.
 */
function getLogoutRedirectUrl(next: string | null, appUrl: string): URL {
  const loginUrl = new URL('/login', appUrl);
  if (!next?.startsWith('/') || next.startsWith('//')) return loginUrl;

  try {
    const destination = new URL(next, loginUrl);
    return destination.origin === loginUrl.origin ? destination : loginUrl;
  } catch {
    return loginUrl;
  }
}

/**
 * Clears the current dashboard auth session and redirects back to login.
 *
 * Use this route for logout links or buttons that should terminate the
 * Supabase cookie session on the server before sending the user to `/login`.
 */
export async function GET(request: NextRequest) {
  const env = getPublicDashboardEnv();
  const supabase = await createDashboardServerSupabaseClient();

  await supabase.auth.signOut();

  return NextResponse.redirect(
    getLogoutRedirectUrl(
      request.nextUrl.searchParams.get('next'),
      env.NEXT_PUBLIC_APP_URL
    )
  );
}
