import { bindDashboardLogin } from '@/lib/account/dashboard-access';
import { dashboardPrincipal } from '@/lib/auth/allowed-identities';
import { getPublicDashboardEnv } from '@/lib/env';
import { createDashboardServerSupabaseClient } from '@/lib/supabase/server';

import { NextRequest, NextResponse } from 'next/server';

import { isLanguage, localPath } from '@bubbles/ui/lib/languages';

/**
 * Exchanges the Supabase PKCE auth code for a cookie-backed session.
 *
 * GitHub OAuth returns to this route with a short-lived auth code. The route
 * completes the server-side session exchange and only then redirects the owner
 * into the protected dashboard shell.
 *
 * @param request Incoming OAuth callback request from Supabase Auth.
 * @returns A redirect to the dashboard home or back to login on failure.
 */
export async function GET(request: NextRequest) {
  const env = getPublicDashboardEnv();
  const code = request.nextUrl.searchParams.get('code');

  const language = request.cookies.get('bv-login-lang')?.value;
  function go(path: '/' | '/login?error=server_error' | '/auth/logout') {
    const target = !isLanguage(language)
      ? path
      : path === '/auth/logout'
        ? path + '?lang=' + language
        : localPath(language, path);
    const response = NextResponse.redirect(
      new URL(target, env.NEXT_PUBLIC_APP_URL),
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
    if (language)
      response.cookies.set('bv-login-lang', '', {
        maxAge: 0,
        path: '/auth/callback',
      });
    return response;
  }
  const failed = () => go('/login?error=server_error');
  if (!code) return failed();
  const supabase = await createDashboardServerSupabaseClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session || !data.user) return failed();

  const claims = await supabase.auth.getClaims(data.session.access_token);
  const principal = claims.error
    ? null
    : dashboardPrincipal(data.user, claims.data?.claims);
  if (!principal) return go('/auth/logout');

  if (await bindDashboardLogin(principal)) {
    // The first token was issued before the invitation could be linked.
    const refreshed = await supabase.auth.refreshSession();
    if (refreshed.error) return failed();
  }
  return go('/');
}
