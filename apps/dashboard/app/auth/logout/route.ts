import { checkDashboardAccess } from '@/lib/auth/session';
import { getPublicDashboardEnv } from '@/lib/env';
import { createDashboardServerSupabaseClient } from '@/lib/supabase/server';

import { NextRequest, NextResponse } from 'next/server';

import { isLanguage, localPath } from '@bubbles/ui/lib/languages';

/**
 * Resolves the requested path against the configured dashboard and returns the
 * exact URL used for the redirect, or the login URL for an invalid destination.
 */
function getLogoutRedirectUrl(
  next: FormDataEntryValue | null,
  appUrl: string
): URL {
  const loginUrl = new URL('/login', appUrl);
  if (
    typeof next !== 'string' ||
    !next.startsWith('/') ||
    next.startsWith('//')
  )
    return loginUrl;

  try {
    const destination = new URL(next, loginUrl);
    return destination.origin === loginUrl.origin ? destination : loginUrl;
  } catch {
    return loginUrl;
  }
}

/** Respond without caching browser-specific authentication results. */
function logoutResponse(status: number) {
  return new NextResponse(null, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

/** Finish an explicit sign-out before following the validated dashboard destination. */
async function finishLogout(destination: URL, scope: 'global' | 'local') {
  const supabase = await createDashboardServerSupabaseClient();
  const { error } = await supabase.auth.signOut({ scope });
  if (error) return logoutResponse(502);
  return NextResponse.redirect(destination, {
    status: 303,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

/** Accept only form submissions from the configured dashboard. Ignore URL-supplied action data. */
export async function POST(request: NextRequest) {
  const { NEXT_PUBLIC_APP_URL: appUrl } = getPublicDashboardEnv();
  if (request.headers.get('origin') !== new URL(appUrl).origin)
    return logoutResponse(403);
  const form = await request.formData().catch(() => null);
  if (!form) return logoutResponse(400);
  return finishLogout(getLogoutRedirectUrl(form.get('next'), appUrl), 'global');
}

/** A revoked account must be able to sign in again without logging out valid sessions via GET. */
export async function GET(request: NextRequest) {
  if (
    request.method !== 'GET' ||
    request.headers.has('next-router-prefetch') ||
    request.headers.get('purpose') === 'prefetch' ||
    request.headers.get('sec-purpose')?.includes('prefetch')
  )
    return logoutResponse(204);
  const { NEXT_PUBLIC_APP_URL: appUrl } = getPublicDashboardEnv();
  const language = request.nextUrl.searchParams.get('lang');
  const target = (path: string) =>
    new URL(isLanguage(language) ? localPath(language, path) : path, appUrl);
  const access = await checkDashboardAccess();
  if (access.status === 403)
    return finishLogout(target('/login?error=access_denied'), 'local');
  return NextResponse.redirect(target(access.status === 200 ? '/' : '/login'), {
    status: 303,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
