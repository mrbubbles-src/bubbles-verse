import type { SetAllCookies } from '@supabase/ssr';
import type { NextRequest } from 'next/server';

import { getDashboardAuthCookieOptions } from '@/lib/auth/cookie-options';
import { getPublicDashboardEnv } from '@/lib/env';

import { NextResponse } from 'next/server';

import {
  isLanguage,
  localPath,
  withoutLanguage,
} from '@bubbles/ui/lib/languages';
import { createServerClient } from '@supabase/ssr';

/**
 * Server Components cannot persist rotated cookies. Make the current request
 * and the browser observe the same session, including chunk deletions.
 * Protected pages still authorize through checkDashboardAccess().
 */
export async function updateDashboardSession(request: NextRequest) {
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
          for (const { name, value, options } of cookies) {
            if (options.maxAge === 0 || !value) request.cookies.delete(name);
            else request.cookies.set(name, value);
          }
          updates.push(...cookies);
          for (const [name, value] of Object.entries(authHeaders)) {
            headers.set(name, value);
          }
        },
      },
    }
  );
  const language = request.nextUrl.pathname.split('/')[1];
  const login = withoutLanguage(request.nextUrl.pathname) === '/login';
  // Only a verified user can trigger the shortcut from /login to /.
  const result = login ? await supabase.auth.getUser().catch(() => null) : null;
  if (!login) await supabase.auth.getClaims().catch(() => null);
  const response =
    result?.data.user && !result.error
      ? NextResponse.redirect(
          new URL(
            isLanguage(language) ? localPath(language) : '/',
            request.url
          ),
          { headers }
        )
      : NextResponse.next({ request, headers });
  for (const { name, value, options } of updates) {
    response.cookies.set(name, value, options);
  }
  return response;
}
