import { bindDashboardLogin } from '@/lib/account/dashboard-access';
import { dashboardPrincipal } from '@/lib/auth/allowed-identities';
import { getPublicDashboardEnv } from '@/lib/env';
import { createDashboardServerSupabaseClient } from '@/lib/supabase/server';

import { NextRequest, NextResponse } from 'next/server';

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

  const failed = () =>
    NextResponse.redirect(
      new URL('/login?error=server_error', env.NEXT_PUBLIC_APP_URL)
    );
  if (!code) return failed();
  const supabase = await createDashboardServerSupabaseClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session || !data.user) return failed();

  const claims = await supabase.auth.getClaims(data.session.access_token);
  const principal = claims.error
    ? null
    : dashboardPrincipal(data.user, claims.data?.claims);
  if (!principal)
    return NextResponse.redirect(
      new URL('/auth/logout', env.NEXT_PUBLIC_APP_URL)
    );

  if (await bindDashboardLogin(principal)) {
    // The first token was issued before the invitation could be linked.
    const refreshed = await supabase.auth.refreshSession();
    if (refreshed.error) return failed();
  }
  return NextResponse.redirect(new URL('/', env.NEXT_PUBLIC_APP_URL));
}
