/** Only public profile details shared by the homepage, metadata and text alternatives. */
export const profile = {
  origin: 'https://mrbubbles-src.dev',
  name: 'Manuel Fahrenholz',
  alias: 'MrBubbles',
  email: 'contact@mrbubbles-src.dev',
  github: 'https://github.com/mrbubbles-src',
  linkedin: 'https://www.linkedin.com/in/manuel-fahrenholz',
  portrait: '/images/manuel.jpg',
} as const;

export const profileTitle = `${profile.name} · ${profile.alias}`;

/** Resolve a site-owned path without trusting a request's host or forwarding its query. */
export function siteUrl(path: `/${string}`) {
  return `${profile.origin}${path}`;
}
