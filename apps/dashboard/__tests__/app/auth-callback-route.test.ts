import { NextRequest } from 'next/server';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createGithubUser,
  githubClaims,
} from '@/__tests__/mocks/github-session';
import { GET } from '@/app/auth/callback/route';

const bindDashboardLogin = vi.fn();
const refreshSession = vi.fn();
vi.mock('@/lib/account/dashboard-access', () => ({
  bindDashboardLogin: (principal: unknown) => bindDashboardLogin(principal),
}));

const exchangeCodeForSessionMock = vi.fn();
const getPublicDashboardEnvMock = vi.fn();

vi.mock('@/lib/env', () => ({
  getPublicDashboardEnv: () => getPublicDashboardEnvMock(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createDashboardServerSupabaseClient: async () => ({
    auth: {
      exchangeCodeForSession: exchangeCodeForSessionMock,
      getClaims: async () => ({ data: { claims: githubClaims } }),
      refreshSession,
    },
  }),
}));

describe('GET /auth/callback', () => {
  beforeEach(() => {
    bindDashboardLogin.mockReset().mockResolvedValue(false);
    refreshSession.mockReset().mockResolvedValue({ error: null });
    getPublicDashboardEnvMock.mockReturnValue({
      NEXT_PUBLIC_APP_URL: 'http://dashboard.mrbubbles.test:3004',
    });
    exchangeCodeForSessionMock.mockReset();
  });

  it('exchanges the auth code and redirects to the dashboard home', async () => {
    getPublicDashboardEnvMock.mockReturnValue({
      NEXT_PUBLIC_APP_URL: 'http://dashboard.mrbubbles.test:3004',
    });
    exchangeCodeForSessionMock.mockResolvedValue({
      data: {
        user: createGithubUser('owner'),
        session: { access_token: 'test' },
      },
      error: null,
    });

    const response = await GET(
      new NextRequest(
        'http://dashboard.mrbubbles.test:3004/auth/callback?code=test-code'
      )
    );

    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith('test-code');
    expect(bindDashboardLogin).toHaveBeenCalledWith(
      expect.objectContaining({
        githubProviderId: '12345',
        userId: githubClaims.sub,
      })
    );
    expect(refreshSession).not.toHaveBeenCalled();
    expect(response.headers.get('location')).toBe(
      'http://dashboard.mrbubbles.test:3004/'
    );
  });

  it('refreshes claims once after binding a new invitation', async () => {
    bindDashboardLogin.mockResolvedValue(true);
    exchangeCodeForSessionMock.mockResolvedValue({
      data: {
        user: createGithubUser('editor'),
        session: { access_token: 'test' },
      },
      error: null,
    });
    await GET(
      new NextRequest(
        'http://dashboard.mrbubbles.test:3004/auth/callback?code=first'
      )
    );
    expect(refreshSession).toHaveBeenCalledTimes(1);
  });

  it('rejects a callback with editable data alone without attempting to bind', async () => {
    exchangeCodeForSessionMock.mockResolvedValue({
      data: {
        user: { ...createGithubUser('editor'), identities: [] },
        session: { access_token: 'test' },
      },
      error: null,
    });
    const response = await GET(
      new NextRequest(
        'http://dashboard.mrbubbles.test:3004/auth/callback?code=invalid'
      )
    );
    expect(response.headers.get('location')).toBe(
      'http://dashboard.mrbubbles.test:3004/auth/logout'
    );
    expect(bindDashboardLogin).not.toHaveBeenCalled();
  });

  it('redirects back to login when the auth code is missing', async () => {
    getPublicDashboardEnvMock.mockReturnValue({
      NEXT_PUBLIC_APP_URL: 'http://dashboard.mrbubbles.test:3004',
    });

    const response = await GET(
      new NextRequest('http://dashboard.mrbubbles.test:3004/auth/callback')
    );

    expect(exchangeCodeForSessionMock).not.toHaveBeenCalled();
    expect(response.headers.get('location')).toBe(
      'http://dashboard.mrbubbles.test:3004/login?error=server_error'
    );
  });
});
