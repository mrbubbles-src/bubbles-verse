import { getPublicDashboardEnv } from '@/lib/env';

import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

import { afterEach, describe, expect, it, vi } from 'vitest';

describe('dashboard env helpers', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reads public env values from explicit NEXT_PUBLIC variables', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://dashboard.mrbubbles.test:3004');
    vi.stubEnv('NEXT_PUBLIC_AUTH_COOKIE_DOMAIN', '.mrbubbles.test');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key');

    expect(getPublicDashboardEnv()).toEqual({
      NEXT_PUBLIC_APP_URL: 'http://dashboard.mrbubbles.test:3004',
      NEXT_PUBLIC_AUTH_COOKIE_DOMAIN: '.mrbubbles.test',
      NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
    });
  });

  it('allows the optional shared auth cookie domain to be omitted', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://dashboard.mrbubbles.test:3004');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key');
    delete process.env.NEXT_PUBLIC_AUTH_COOKIE_DOMAIN;

    expect(getPublicDashboardEnv()).toEqual({
      NEXT_PUBLIC_APP_URL: 'http://dashboard.mrbubbles.test:3004',
      NEXT_PUBLIC_AUTH_COOKIE_DOMAIN: undefined,
      NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
    });
  });
});

describe('Cloudinary build settings', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    [undefined, ''],
    ['false', ''],
    ['unexpected', ''],
    ['true', 'true'],
  ])('exposes a public switch for %s', async (value, expected) => {
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN', value);
    const { default: configure } = await import('../../next.config');
    const config = await configure('phase-test');
    expect(config.env?.NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN).toBe(expected);
  });
});

describe('Dashboard build preflight', () => {
  const argv = process.argv;

  afterEach(() => {
    process.argv = argv;
    vi.unstubAllEnvs();
    vi.doUnmock('@bubbles/social-cards/prepare');
    vi.resetModules();
  });

  it('checks public settings before preparing images but allows type generation', async () => {
    const prepare = vi.fn();
    vi.doMock('@bubbles/social-cards/prepare', () => ({
      withSocialCards: () => prepare,
    }));
    const { default: configure } = await import('../../next.config');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', undefined);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test-key');
    vi.stubEnv('NEXT_PUBLIC_AUTH_COOKIE_DOMAIN', undefined);

    process.argv = ['node', 'next', 'build'];
    await expect(configure(PHASE_PRODUCTION_BUILD)).rejects.toThrow(
      'NEXT_PUBLIC_APP_URL'
    );
    expect(prepare).not.toHaveBeenCalled();

    process.argv = ['node', 'next', 'typegen'];
    await configure(PHASE_PRODUCTION_BUILD);
    expect(prepare).toHaveBeenCalledTimes(1);

    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3004');
    process.argv = ['node', 'next', 'build'];
    await configure(PHASE_PRODUCTION_BUILD);
    expect(prepare).toHaveBeenCalledTimes(2);
  });
});
