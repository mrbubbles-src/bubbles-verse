import { NextRequest } from 'next/server';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, POST } from '@/app/auth/logout/route';

const dashboardOrigin = 'https://dashboard.example.test:8443';
const signOut = vi.fn();
const checkAccess = vi.fn();

vi.mock('@/lib/auth/session', () => ({
  checkDashboardAccess: () => checkAccess(),
}));

vi.mock('@/lib/env', () => ({
  getPublicDashboardEnv: () => ({ NEXT_PUBLIC_APP_URL: dashboardOrigin }),
}));
vi.mock('@/lib/supabase/server', () => ({
  createDashboardServerSupabaseClient: async () => ({ auth: { signOut } }),
}));

/** Submit optional form data from an explicit browser origin. */
function logoutRequest(next?: string, origin: string | null = dashboardOrigin) {
  const body = new URLSearchParams();
  if (next !== undefined) body.set('next', next);
  return new NextRequest(
    dashboardOrigin + '/auth/logout?next=/should-not-apply',
    { method: 'POST', headers: origin ? { origin } : {}, body }
  );
}

beforeEach(() => {
  signOut.mockReset().mockResolvedValue({ error: null });
  checkAccess.mockReset().mockResolvedValue({ status: 200 });
});

describe('POST /auth/logout', () => {
  it.each([
    null,
    'https://other.example.test',
    'https://dashboard.example.test',
  ])('rejects a missing or unexpected origin (%s)', async (origin) => {
    const response = await POST(logoutRequest('/profile', origin));
    expect(response.status).toBe(403);
    expect(signOut).not.toHaveBeenCalled();
  });

  it('rejects a request without form data before talking to the provider', async () => {
    const request = new NextRequest(dashboardOrigin + '/auth/logout', {
      method: 'POST',
      headers: { origin: dashboardOrigin, 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect((await POST(request)).status).toBe(400);
    expect(signOut).not.toHaveBeenCalled();
  });

  it('does not confirm a failed sign-out', async () => {
    signOut.mockResolvedValue({ error: { message: 'unavailable' } });
    const response = await POST(logoutRequest());
    expect(response.status).toBe(502);
    expect(response.headers.has('location')).toBe(false);
  });

  it('signs out and preserves a normalized dashboard path, query and fragment', async () => {
    const response = await POST(
      logoutRequest('/account/../profile?view=links#details')
    );
    expect(signOut).toHaveBeenCalledOnce();
    expect(signOut).toHaveBeenCalledWith({ scope: 'global' });
    expect(response.status).toBe(303);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('location')).toBe(
      dashboardOrigin + '/profile?view=links#details'
    );
  });

  it.each([
    undefined,
    'profile',
    '/\\',
    'https://docs.example.test',
    '//docs.example.test',
  ])(
    'uses dashboard login for an absent or non-local destination (%s)',
    async (next) => {
      const response = await POST(logoutRequest(next));
      expect(response.headers.get('location')).toBe(dashboardOrigin + '/login');
      expect(signOut).toHaveBeenCalledOnce();
    }
  );
});

describe('GET /auth/logout', () => {
  it.each([200, 401])('keeps state unchanged for status %s', async (status) => {
    checkAccess.mockResolvedValue({ status });
    const response = await GET(
      new NextRequest(dashboardOrigin + '/auth/logout?next=/profile')
    );
    expect(signOut).not.toHaveBeenCalled();
    expect(response.headers.get('location')).toBe(
      dashboardOrigin + (status === 200 ? '/' : '/login')
    );
  });
  it('clears only the rejected dashboard session after a server access check', async () => {
    checkAccess.mockResolvedValue({ status: 403 });
    const response = await GET(
      new NextRequest(dashboardOrigin + '/auth/logout')
    );
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(response.headers.get('location')).toBe(
      dashboardOrigin + '/login?error=access_denied'
    );
  });
  it.each([
    new NextRequest(dashboardOrigin + '/auth/logout', { method: 'HEAD' }),
    new NextRequest(dashboardOrigin + '/auth/logout', {
      headers: { 'Next-Router-Prefetch': '1' },
    }),
    new NextRequest(dashboardOrigin + '/auth/logout', {
      headers: { 'Sec-Purpose': 'prefetch' },
    }),
  ])('does not process a background request', async (request) => {
    expect((await GET(request)).status).toBe(204);
    expect(checkAccess).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });
});
