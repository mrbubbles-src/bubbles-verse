export type SupabaseAuthCookieOptionsInput = {
  appUrl: string;
  cookieDomain?: string;
};

const sharedAppDomains = new Set(['mrbubbles.test', 'mrbubbles-src.dev']);

/** Returns the owned parent domain for a direct app subdomain. */
export function getSharedAuthCookieDomain(hostname: string) {
  const firstDot = hostname.indexOf('.');
  if (firstDot <= 0) return undefined;

  const parent = hostname.slice(firstDot + 1).toLowerCase();
  return sharedAppDomains.has(parent) ? `.${parent}` : undefined;
}

/**
 * Builds shared Supabase auth cookie options for browser and server clients.
 *
 * @param input App URL plus optional explicit cookie-domain override.
 * @returns Cookie options compatible with `@supabase/ssr` client factories.
 */
export function getSupabaseAuthCookieOptions({
  appUrl,
  cookieDomain,
}: SupabaseAuthCookieOptionsInput) {
  const parsedAppUrl = new URL(appUrl);
  const sharedCookieDomain =
    cookieDomain ?? getSharedAuthCookieDomain(parsedAppUrl.hostname);

  return {
    ...(sharedCookieDomain ? { domain: sharedCookieDomain } : {}),
    path: '/',
    sameSite: 'lax' as const,
    secure: parsedAppUrl.protocol === 'https:',
  };
}
