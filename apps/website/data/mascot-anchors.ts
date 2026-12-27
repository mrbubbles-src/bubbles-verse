import type { Mascot } from './mascots';

const reserved = [
  'oben',
  'inhalt',
  'projekte',
  'projects-title',
  'bubbles-verse',
  'mascots-title',
  'werdegang',
  'career-title',
  'kontakt',
  'contact-title',
  'other-title',
  'other-projects',
  'site-header',
  'about',
  'the-crew',
  'crew-title',
];

function slug(name: string) {
  return (
    name
      .trim()
      .toLowerCase()
      .replaceAll('ß', 'ss')
      .normalize('NFKD')
      .replace(/\p{Mark}+/gu, '')
      .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
      .replace(/^-|-$/g, '') || 'mascot'
  );
}

/** Keep name collisions deterministic when the dashboard reorders siblings. */
export function mascotAnchors(items: readonly Pick<Mascot, 'id' | 'name'>[]) {
  const anchors = new Map<string, string>();
  const used = new Set(reserved);
  for (const { id, name } of [...items].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  )) {
    const base = slug(name);
    let anchor = base;
    for (let suffix = 2; used.has(anchor); suffix++)
      anchor = base + '-' + suffix;
    used.add(anchor);
    anchors.set(id, anchor);
  }
  return anchors;
}
