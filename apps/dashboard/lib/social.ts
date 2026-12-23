/** Only public product copy. Keep account, usage and editor state out of link previews. */
export const brand = {
  name: 'Bubbles-Verse',
  host: 'dashboard.mrbubbles-src.dev',
  accent: '#a5ceff',
  glow: '#344975',
};

export const dashboard = {
  title: 'Dashboard',
  description: 'Hier laufen die Fäden meiner Apps zusammen.',
} as const;

export function dashboardOrigin() {
  const url = URL.parse(process.env.NEXT_PUBLIC_APP_URL ?? '');
  if (
    url &&
    ['https:', 'http:'].includes(url.protocol) &&
    !url.username &&
    !url.password
  )
    return new URL(url.origin);
  return new URL('https://' + brand.host);
}
