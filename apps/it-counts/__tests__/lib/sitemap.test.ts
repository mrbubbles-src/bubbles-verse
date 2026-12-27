import { resolveSiteUrl } from '@/lib/site-url';
import { metadataFor } from '@/lib/social';

import { afterEach, describe, expect, it, vi } from 'vitest';

import robots from '@/app/robots';
import sitemap from '@/app/sitemap';

afterEach(() => vi.unstubAllEnvs());

describe('It Counts discovery', () => {
  it('only advertises the localized landing and explanation pages', () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('CONTEXT', undefined);
    vi.stubEnv('VERCEL_TARGET_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://walk.example/about?private=1');
    const base = resolveSiteUrl();
    expect(robots().sitemap).toBe('https://walk.example/sitemap.xml');
    const entries = sitemap();
    expect(entries.map((entry) => entry.url)).toEqual([
      'https://walk.example/de',
      'https://walk.example/en',
      'https://walk.example/de/about',
      'https://walk.example/en/about',
    ]);
    for (const key of ['', 'about'] as const) {
      for (const lang of ['de', 'en'] as const) {
        const { alternates } = metadataFor(key, lang);
        const url = new URL(alternates.canonical, base).href;
        expect(
          entries.find((entry) => entry.url === url)?.alternates?.languages
        ).toEqual({
          de: new URL(alternates.languages.de, base).href,
          en: new URL(alternates.languages.en, base).href,
        });
      }
    }
  });

  it('does not advertise a preview or a URL containing credentials', () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(sitemap()).toEqual([]);
    expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('VERCEL_TARGET_ENV', 'staging');
    expect(sitemap()).toEqual([]);
    expect(resolveSiteUrl('https://user:pass@walk.example/').href).toBe(
      'https://it-counts.mrbubbles-src.dev/'
    );
  });
});
