import process from 'node:process';

import { afterEach, expect, spyOn, test } from 'bun:test';

import robots from '../app/robots';
import sitemap, { dynamic } from '../app/sitemap';
import * as categories from '../lib/cache';
import { getVaultMetadataBase } from '../lib/metadata';

const env = [
  'VERCEL_ENV',
  'CONTEXT',
  'VERCEL_TARGET_ENV',
  'NEXT_PUBLIC_APP_URL',
];
const saved = new Map(env.map((key) => [key, process.env[key]]));
afterEach(() => {
  for (const [key, value] of saved) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('each sitemap reads current publication state and only exposes canonical paths', async () => {
  process.env.VERCEL_ENV = 'production';
  delete process.env.CONTEXT;
  delete process.env.VERCEL_TARGET_ENV;
  process.env.NEXT_PUBLIC_APP_URL = 'https://learn.example/demo?token=example';
  const read = spyOn(categories, 'getCachedCategories');
  try {
    expect(dynamic).toBe('force-dynamic');
    expect(robots().sitemap).toBe(
      new URL('/sitemap.xml', getVaultMetadataBase()).href
    );
    const published = {
      slug: 'css/Größen & Maße',
      published: true,
      title: 'Unused',
    };
    const fixtures = [
      {
        vaultEntries: [
          published,
          { slug: 'draft', published: false },
          { slug: 'unknown' },
          ...['../admin', 'a//b', './test', 'a/'.repeat(122)].map((slug) => ({
            slug,
            published: true,
          })),
        ],
      },
      { vaultEntries: [published] },
    ];
    read
      .mockResolvedValueOnce(fixtures)
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(fixtures);
    const initial = await sitemap();
    expect(initial.map(({ url }) => new URL(url).pathname)).toEqual([
      '/de',
      '/en',
      '/de/vault',
      '/en/vault',
      '/de/vault/css/Gr%C3%B6%C3%9Fen%20%26%20Ma%C3%9Fe',
      '/en/vault/css/Gr%C3%B6%C3%9Fen%20%26%20Ma%C3%9Fe',
    ]);
    for (const item of initial) {
      expect(item.url.startsWith('https://learn.example/')).toBe(true);
      expect(Object.values(item.alternates.languages)).toContain(item.url);
    }
    expect(await sitemap()).toEqual(initial.slice(0, 4));
    await expect(sitemap()).rejects.toThrow('offline');
    expect(await sitemap()).toEqual(initial);
    process.env.VERCEL_ENV = 'preview';
    expect(await sitemap()).toEqual([]);
    expect(robots().sitemap).toBeUndefined();
    expect(read).toHaveBeenCalledTimes(4);
  } finally {
    read.mockRestore();
  }
});
