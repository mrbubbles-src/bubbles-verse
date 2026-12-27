import type { CookieMethodsServer } from '@supabase/ssr';

import { NextRequest } from 'next/server';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { config, proxy } from '@/proxy';

const getUser = vi.fn();
const getClaims = vi.fn();
const serverClient = vi.fn(
  (
    _url: string,
    _key: string,
    { cookies }: { cookies: CookieMethodsServer }
  ) => ({
    auth: {
      getUser: () => getUser(cookies),
      getClaims: () => getClaims(cookies),
    },
  })
);

vi.mock('@supabase/ssr', () => ({
  createServerClient: (...args: Parameters<typeof serverClient>) =>
    serverClient(...args),
}));

/** Make a local dashboard request with optional raw, synthetic cookies. */
function createRequest(pathname: string, cookie?: string) {
  return new NextRequest(`http://dashboard.mrbubbles.test:3004${pathname}`, {
    headers: cookie ? { cookie } : {},
  });
}

describe('proxy', () => {
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://dashboard.mrbubbles.test:3004');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://test.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'local-test');
    getUser.mockReset();
    getClaims.mockReset().mockResolvedValue({ data: null, error: null });
    serverClient.mockClear();
  });

  it.each(['en', 'de'])(
    'preserves filters on unprefixed requests before sign-in (%s)',
    async (lang) => {
      const req = createRequest('/vault/entries?page=3&q=Orbit');
      req.headers.set('accept-language', lang);
      const response = await proxy(req);
      expect(response.headers.get('location')).toBe(
        req.nextUrl.origin + '/' + lang + '/vault/entries?page=3&q=Orbit'
      );
      expect(response.headers.get('vary')).toMatch(/accept-language/i);
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(serverClient).not.toHaveBeenCalled();
    }
  );

  it.each(['/en', '/en/vault/drafts', '/de/vault/drafts'])(
    'redirects anonymous requests for %s to login without checking Supabase',
    async (path) => {
      const request = createRequest(path);
      const response = await proxy(request);
      expect(response.headers.get('location')).toBe(
        request.nextUrl.origin + path.slice(0, 3) + '/login'
      );
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(serverClient).not.toHaveBeenCalled();
    }
  );

  it('redirects a verified user and forwards the refreshed cookies and cache headers', async () => {
    getUser.mockImplementation(async (cookies: CookieMethodsServer) => {
      expect(await cookies.getAll()).toContainEqual({
        name: 'sb-test-auth-token.0',
        value: 'old',
      });
      await cookies.setAll?.(
        [
          {
            name: 'sb-test-auth-token.0',
            value: 'refreshed',
            options: { path: '/', domain: '.mrbubbles.test' },
          },
        ],
        { 'Cache-Control': 'private, no-store', Pragma: 'no-cache' }
      );
      return { data: { user: { id: 'local-user' } }, error: null };
    });
    const response = await proxy(
      createRequest('/en/login', 'sb-test-auth-token.0=old')
    );
    expect(response.headers.get('location')).toBe(
      'http://dashboard.mrbubbles.test:3004/en'
    );
    expect(response.cookies.get('sb-test-auth-token.0')).toMatchObject({
      value: 'refreshed',
      domain: '.mrbubbles.test',
    });
    expect(response.headers.get('pragma')).toBe('no-cache');
  });

  it.each(['sb-test-auth-token', 'sb-test-auth-token.1'])(
    'allows login when %s is stale and forwards provider cleanup',
    async (name) => {
      getUser.mockImplementation(async (cookies: CookieMethodsServer) => {
        await cookies.setAll?.(
          [{ name, value: '', options: { path: '/', maxAge: 0 } }],
          { 'Cache-Control': 'private, no-store' }
        );
        return { data: { user: null }, error: { message: 'Expired' } };
      });
      expect(
        (await proxy(createRequest('/de', name + '=expired'))).status
      ).toBe(200);
      expect(getClaims).toHaveBeenCalledOnce();
      expect(getUser).not.toHaveBeenCalled();
      const response = await proxy(
        createRequest('/en/login', name + '=expired')
      );
      expect(response.headers.get('location')).toBeNull();
      expect(response.cookies.get(name)?.maxAge).toBe(0);
      expect(response.headers.get('cache-control')).toContain('no-store');
    }
  );

  it('persists rotated cookies on protected pages and removes stale chunks before rendering', async () => {
    const request = createRequest(
      '/de/account',
      'sb-test-auth-token.0=old; sb-test-auth-token.1=old-tail'
    );
    getClaims.mockImplementation(async (cookies: CookieMethodsServer) => {
      await cookies.setAll?.(
        [
          {
            name: 'sb-test-auth-token.0',
            value: 'new',
            options: { path: '/', domain: '.mrbubbles.test' },
          },
          {
            name: 'sb-test-auth-token.1',
            value: '',
            options: { path: '/', maxAge: 0 },
          },
        ],
        { 'Cache-Control': 'private, no-store' }
      );
      return { data: { claims: { sub: 'authenticated' } }, error: null };
    });
    const response = await proxy(request);
    expect(response.status).toBe(200);
    expect(request.cookies.get('sb-test-auth-token.0')?.value).toBe('new');
    expect(request.cookies.has('sb-test-auth-token.1')).toBe(false);
    expect(response.cookies.get('sb-test-auth-token.0')).toMatchObject({
      value: 'new',
      domain: '.mrbubbles.test',
    });
    expect(response.cookies.get('sb-test-auth-token.1')?.maxAge).toBe(0);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('location')).toBeNull();
    expect(getUser).not.toHaveBeenCalled();
  });

  it('keeps login reachable and preserves cookies when auth is unavailable', async () => {
    getUser.mockRejectedValue(new Error('Unavailable'));
    const response = await proxy(
      createRequest('/en/login', 'sb-test-auth-token=old')
    );
    expect(response.status).toBe(200);
    expect(response.headers.has('location')).toBe(false);
    expect(response.cookies.getAll()).toHaveLength(0);
  });

  it('allows public login requests and malformed cookie names without calling Supabase', async () => {
    expect((await proxy(createRequest('/en/login'))).status).toBe(200);
    expect(
      (await proxy(createRequest('/en/login', 'sb-test-auth-token.invalid=x')))
        .status
    ).toBe(200);
    expect(serverClient).not.toHaveBeenCalled();
  });

  it('keeps filters on a legacy URL and negotiates before checking the session', async () => {
    const request = createRequest('/vault/entries?page=3');
    request.headers.set('accept-language', 'en-GB,de;q=0.8');
    const response = await proxy(request);
    expect(response.headers.get('location')).toBe(
      'http://dashboard.mrbubbles.test:3004/en/vault/entries?page=3'
    );
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(serverClient).not.toHaveBeenCalled();
  });

  it('matches only dashboard page routes', () => {
    expect(config.matcher).toEqual([
      '/',
      '/login',
      '/account',
      '/ai-usage',
      '/profile',
      '/website/texts',
      '/website/project-texts',
      '/website/career',
      '/website/mascots',
      '/vault',
      '/vault/categories',
      '/vault/drafts',
      '/vault/entries',
      '/vault/entries/new',
      '/vault/entries/:id',
      '/vault/preview/new',
      '/vault/preview/:id',
      '/:lang(de|en)/:path*',
    ]);
  });
});
