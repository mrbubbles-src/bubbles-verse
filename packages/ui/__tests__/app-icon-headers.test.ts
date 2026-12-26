// @vitest-environment node

import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';

import { afterEach, expect, it, vi } from 'vitest';

import { appIconHeaders } from '../src/lib/app-icon-headers';

afterEach(() => vi.unstubAllEnvs());

async function policy(path: string) {
  const response = await unstable_getResponseFromNextConfig({
    url: 'https://app.test' + path,
    nextConfig: { headers: appIconHeaders },
  });
  return response.headers.get('cache-control');
}

it('limits browser reuse to the public SVG icon in production', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  expect(await policy('/icon0.svg?icon0.example.svg')).toBe(
    'public, max-age=3600, must-revalidate'
  );
  for (const path of ['/icon0xsvg', '/icon1.png', '/de', '/api/icon0.svg']) {
    expect(await policy(path)).toBeNull();
  }
});

it('does not cache development artwork', async () => {
  vi.stubEnv('NODE_ENV', 'development');
  expect(await policy('/icon0.svg')).toBeNull();
});
