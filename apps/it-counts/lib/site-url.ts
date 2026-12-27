/** Share the configured origin between HTML metadata and crawler documents. */
export function resolveSiteUrl(value = process.env.NEXT_PUBLIC_SITE_URL) {
  const site = URL.parse(value ?? '');
  return site &&
    ['http:', 'https:'].includes(site.protocol) &&
    !site.username &&
    !site.password
    ? new URL(site.origin)
    : new URL('https://it-counts.mrbubbles-src.dev');
}
