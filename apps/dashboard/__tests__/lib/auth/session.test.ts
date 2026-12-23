import {
  checkDashboardAccess,
  requireDashboardManagerSession,
  requireDashboardSession,
  requireOwnerSession,
} from '@/lib/auth/session';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createGithubUser,
  githubClaims,
} from '@/__tests__/mocks/github-session';

const redirectMock = vi.fn<(href: string) => never>();
const getUserMock = vi.fn();
const getDashboardAccessForSessionMock = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: (href: string) => redirectMock(href),
}));

vi.mock('@/lib/account/dashboard-access', () => ({
  getDashboardAccessForSession: (identity: {
    githubUsername: string;
    email: string;
  }) => getDashboardAccessForSessionMock(identity),
}));

vi.mock('@/lib/supabase/server', () => ({
  createDashboardServerSupabaseClient: async () => ({
    auth: {
      getUser: getUserMock,
      getClaims: async () => ({ data: { claims: githubClaims } }),
    },
  }),
}));

describe('dashboard session helpers', () => {
  beforeEach(() => {
    redirectMock.mockReset();
    redirectMock.mockImplementation((href) => {
      throw new Error(`NEXT_REDIRECT:${href}`);
    });
    getUserMock.mockReset();
    getDashboardAccessForSessionMock.mockReset();
  });

  it('redirects anonymous visitors to the login page', async () => {
    getUserMock.mockResolvedValue({
      data: {
        user: null,
      },
    });

    await expect(requireDashboardSession()).rejects.toThrow(
      'NEXT_REDIRECT:/login'
    );
  });

  it('denies a matching editable profile without a provider identity before querying access', async () => {
    const user = createGithubUser('owner');
    user.identities = [];
    user.user_metadata.user_name = 'owner';
    getUserMock.mockResolvedValue({ data: { user } });
    await expect(checkDashboardAccess()).resolves.toEqual({ status: 403 });
    expect(getDashboardAccessForSessionMock).not.toHaveBeenCalled();
  });

  it('logs out GitHub users that do not have an access row', async () => {
    getUserMock.mockResolvedValue({
      data: {
        user: createGithubUser('stranger'),
      },
    });
    getDashboardAccessForSessionMock.mockResolvedValue(null);

    await expect(requireDashboardSession()).rejects.toThrow(
      'NEXT_REDIRECT:/auth/logout'
    );
  });

  it('logs out GitHub users whose dashboard access is disabled', async () => {
    getUserMock.mockResolvedValue({
      data: {
        user: createGithubUser('editor'),
      },
    });
    getDashboardAccessForSessionMock.mockResolvedValue({
      githubUsername: 'editor',
      email: 'editor@example.test',
      note: null,
      userRole: 'editor',
      dashboardAccess: false,
      createdAt: '2026-04-18T00:00:00.000Z',
    });

    await expect(requireDashboardSession()).rejects.toThrow(
      'NEXT_REDIRECT:/auth/logout'
    );
  });

  it('returns the full dashboard session for an active access row', async () => {
    const user = createGithubUser('mrbubbles-src');
    const accessEntry = {
      githubUsername: 'mrbubbles-src',
      email: 'mrbubbles-src@example.test',
      note: 'owner',
      userRole: 'owner',
      dashboardAccess: true,
      createdAt: '2026-04-18T00:00:00.000Z',
    };

    getUserMock.mockResolvedValue({
      data: {
        user,
      },
    });
    getDashboardAccessForSessionMock.mockResolvedValue(accessEntry);

    await expect(requireDashboardSession()).resolves.toEqual({
      user,
      accessEntry,
      githubUsername: 'mrbubbles-src',
    });
    expect(getDashboardAccessForSessionMock).toHaveBeenCalledWith({
      githubUsername: 'mrbubbles-src',
      email: 'mrbubbles-src@example.test',
      githubProviderId: '12345',
      userId: githubClaims.sub,
      sessionId: githubClaims.session_id,
    });
  });

  it('redirects non-owner dashboard users away from owner-only routes', async () => {
    getUserMock.mockResolvedValue({
      data: {
        user: createGithubUser('editor'),
      },
    });
    getDashboardAccessForSessionMock.mockResolvedValue({
      githubUsername: 'editor',
      email: 'editor@example.test',
      note: null,
      userRole: 'editor',
      dashboardAccess: true,
      createdAt: '2026-04-18T00:00:00.000Z',
    });

    await expect(requireOwnerSession()).rejects.toThrow('NEXT_REDIRECT:/');
  });

  it('allows editors through the shared dashboard manager gate', async () => {
    const user = createGithubUser('editor');
    const accessEntry = {
      githubUsername: 'editor',
      email: 'editor@example.test',
      note: null,
      userRole: 'editor',
      dashboardAccess: true,
      createdAt: '2026-04-18T00:00:00.000Z',
    };

    getUserMock.mockResolvedValue({
      data: {
        user,
      },
    });
    getDashboardAccessForSessionMock.mockResolvedValue(accessEntry);

    await expect(requireDashboardManagerSession()).resolves.toEqual({
      user,
      accessEntry,
      githubUsername: 'editor',
    });
  });
});
