import type { SetAllCookies } from '@supabase/ssr';
import type { NextRequest } from 'next/server';

import { getDashboardAuthCookieOptions } from '@/lib/auth/cookie-options';
import { getPublicDashboardEnv } from '@/lib/env';

import { NextResponse } from 'next/server';

import { createServerClient } from '@supabase/ssr';

/**
 * Redirects a login request only when Supabase confirms the user. Writes refreshed
 * or removed cookie chunks to the chosen response with the provider's cache headers.
 */
export async function getDashboardLoginResponse(request: NextRequest) {
  const env = getPublicDashboardEnv();
  const updates: Parameters<SetAllCookies>[0] = [];
  const headers = new Headers({ 'Cache-Control': 'private, no-store' });
  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: getDashboardAuthCookieOptions({
        appUrl: env.NEXT_PUBLIC_APP_URL,
        cookieDomain: env.NEXT_PUBLIC_AUTH_COOKIE_DOMAIN,
      }),
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookies, authHeaders) {
          updates.push(...cookies);
          for (const [name, value] of Object.entries(authHeaders)) {
            headers.set(name, value);
          }
        },
      },
    }
  );
  const result = await supabase.auth.getUser().catch(() => null);
  const response =
    result?.data.user && !result.error
      ? NextResponse.redirect(new URL('/', request.url), { headers })
      : NextResponse.next({ request, headers });
  for (const { name, value, options } of updates) {
    response.cookies.set(name, value, options);
  }
  return response;
}
