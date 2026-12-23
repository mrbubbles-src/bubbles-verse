const PRODUCTION_URL = 'https://teacherbuddy.mrbubbles-src.dev';

/**
 * Resolves the canonical site URL from environment variables.
 * Checks `NEXT_PUBLIC_SITE_URL` first, then Vercel env vars, then falls back
 * to the production URL.
 */
export function resolveSiteUrl(): URL {
  const vercel = (
    process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL
  )?.trim();
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL?.trim(),
    vercel ? `https://${vercel}` : undefined,
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const url = URL.parse(candidate);
    if (
      url &&
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username &&
      !url.password
    ) {
      return new URL(url.origin);
    }
  }

  return new URL(PRODUCTION_URL);
}
