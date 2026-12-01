import { NextRequest } from 'next/server';

import { describe, expect, it } from 'vitest';

import {
  getOptimisticSupabaseSession,
  getSharedAuthCookieDomain,
  getSupabaseAuthCookieOptions,
  hasSupabaseAuthSessionCookie,
} from '../src';

describe('supabase access auth helpers', () => {
  it('derives shared cookie domains for local app subdomains', () => {
    expect(getSharedAuthCookieDomain('studio.mrbubbles.test')).toBe(
      '.mrbubbles.test'
    );
  });

  it('keeps localhost cookies host-scoped', () => {
    expect(getSharedAuthCookieDomain('localhost')).toBeUndefined();
  });

  it.each([
    '127.0.0.1',
    '[::1]',
    'a.b.localhost',
    'preview.vercel.app',
    'app.mrbubbles-src.dev.example.org',
    'a.nested.mrbubbles-src.dev',
  ])('keeps %s host-only by default', (host) => {
    expect(
      getSupabaseAuthCookieOptions({ appUrl: `https://${host}` })
    ).not.toHaveProperty('domain');
  });

  it('honors an explicit shared domain on another deployment', () => {
    expect(
      getSupabaseAuthCookieOptions({
        appUrl: 'https://app.example.org',
        cookieDomain: '.example.org',
      }).domain
    ).toBe('.example.org');
  });

  it('builds Supabase SSR auth cookie options', () => {
    expect(
      getSupabaseAuthCookieOptions({
        appUrl: 'https://dashboard.mrbubbles-src.dev',
      })
    ).toEqual({
      domain: '.mrbubbles-src.dev',
      path: '/',
      sameSite: 'lax',
      secure: true,
    });
  });

  it('detects Supabase auth-token cookies without validating authorization', () => {
    expect(
      hasSupabaseAuthSessionCookie([{ name: 'sb-local-auth-token' }])
    ).toBe(true);
    expect(
      hasSupabaseAuthSessionCookie([{ name: 'sb-local-code-verifier' }])
    ).toBe(false);
  });

  it.each(['sb-studio-auth-token.0', 'sb-studio-auth-token.12'])(
    'recognizes a numbered session chunk named %s',
    (name) => {
      expect(hasSupabaseAuthSessionCookie([{ name }])).toBe(true);
    }
  );

  it.each([
    'sb-studio-auth-token-code-verifier',
    'sb-studio-auth-token-code-verifier.0',
    'sb-studio-auth-token.user',
    'sb-studio-auth-token.2x',
    'sb-studio-auth-token.01',
  ])('does not infer a session from %s', (name) => {
    const request = new NextRequest('https://app.example.org/', {
      headers: { cookie: `${name}=value` },
    });
    expect(getOptimisticSupabaseSession(request).hasSession).toBe(false);
  });

  it('returns an optimistic Next proxy response with the session-cookie flag', () => {
    const request = new NextRequest('http://studio.mrbubbles.test:3005/', {
      headers: {
        cookie: 'sb-test-auth-token=value',
      },
    });

    const result = getOptimisticSupabaseSession(request);

    expect(result.hasSession).toBe(true);
    expect(result.response.status).toBe(200);
  });
});
