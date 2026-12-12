import { resolveSiteUrl } from '@/lib/site-url';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('public site origin', () => {
  beforeEach(() => {
    for (const name of [
      'NEXT_PUBLIC_SITE_URL',
      'VERCEL_PROJECT_PRODUCTION_URL',
      'VERCEL_URL',
    ]) {
      vi.stubEnv(name, undefined);
    }
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  it('selects one explicit origin for page and crawl metadata', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3002/test/?q=1');
    vi.stubEnv('VERCEL_URL', 'preview.example');
    expect(resolveSiteUrl().href).toBe('http://localhost:3002/');
  });
  it.each(['broken', 'ftp://example.com', 'https://user:pass@example.com/'])(
    'ignores malformed or non-public site configuration %s',
    (value) => {
      vi.stubEnv('NEXT_PUBLIC_SITE_URL', value);
      vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'school.example');
      expect(resolveSiteUrl().origin).toBe('https://school.example');
    }
  );
  it('uses the public fallback if no URL is configured', () => {
    expect(resolveSiteUrl().origin).toBe(
      'https://teacherbuddy.mrbubbles-src.dev'
    );
  });
});
