import { getSupabaseAuthCookieOptions } from '@bubbles/supabase-access/auth';

export { getSharedAuthCookieDomain } from '@bubbles/supabase-access/auth';

/**
 * Returns the dashboard auth cookie options shared by browser and server
 * Supabase clients.
 *
 * Direct subdomains of mrbubbles.test and mrbubbles-src.dev share cookies
 * by default. Other hosts use host-only cookies unless the caller supplies
 * a cookie domain via NEXT_PUBLIC_AUTH_COOKIE_DOMAIN.
 */
export function getDashboardAuthCookieOptions({
  appUrl,
  cookieDomain,
}: {
  appUrl: string;
  cookieDomain?: string;
}) {
  return getSupabaseAuthCookieOptions({ appUrl, cookieDomain });
}
