import { NextRequest } from 'next/server';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/auth/logout/route';

const dashboardOrigin = 'https://dashboard.example.test:8443';
const signOut = vi.fn();

vi.mock('@/lib/env', () => ({
  getPublicDashboardEnv: () => ({ NEXT_PUBLIC_APP_URL: dashboardOrigin }),
}));
vi.mock('@/lib/supabase/server', () => ({
  createDashboardServerSupabaseClient: async () => ({ auth: { signOut } }),
}));

/** Build a synthetic request on a different origin to verify the configured redirect base. */
function logoutRequest(next?: string) {
  const url = new URL('https://preview.example.test/auth/logout');
  if (next !== undefined) url.searchParams.set('next', next);
  return new NextRequest(url);
}

describe('GET /auth/logout', () => {
  beforeEach(() => {
    signOut.mockClear();
  });

  it('signs out and preserves a normalized dashboard path, query and fragment', async () => {
    const response = await GET(
      logoutRequest('/account/../profile?view=links#details')
    );
    expect(signOut).toHaveBeenCalledOnce();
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
      const response = await GET(logoutRequest(next));
      expect(response.headers.get('location')).toBe(dashboardOrigin + '/login');
      expect(signOut).toHaveBeenCalledOnce();
    }
  );
});
