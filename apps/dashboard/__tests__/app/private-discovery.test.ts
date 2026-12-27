import { readFile } from 'node:fs/promises';

import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';

import { afterEach, expect, it, vi } from 'vitest';

import configure from '../../next.config';

afterEach(() => vi.unstubAllEnvs());

it('keeps pages and public files out of search without replacing the icon cache policy', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  const nextConfig = await configure('phase-test');
  for (const path of [
    '/',
    '/de/login',
    '/en',
    '/de/website/mascots',
    '/llms.txt',
    '/icon0.svg',
  ]) {
    const response = await unstable_getResponseFromNextConfig({
      url: 'https://private.example' + path,
      nextConfig,
    });
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    if (path === '/icon0.svg') {
      expect(response.headers.get('cache-control')).toBe(
        'public, max-age=3600, must-revalidate'
      );
    }
  }
});

it('offers only a bilingual notice without a site directory or account links', async () => {
  const notice = await readFile(
    new URL('../../public/llms.txt', import.meta.url),
    'utf8'
  );
  expect(notice).toContain('Dieses Dashboard ist privat.');
  expect(notice).toContain('This dashboard is private.');
  expect(notice).not.toMatch(/https?:|@|\//i);
  const robots = await readFile(
    new URL('../../public/robots.txt', import.meta.url),
    'utf8'
  );
  expect(robots).not.toMatch(/sitemap:|disallow:\s*\/\s*$/im);
});
