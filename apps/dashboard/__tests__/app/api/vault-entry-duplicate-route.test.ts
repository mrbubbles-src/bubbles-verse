import { NextRequest } from 'next/server';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createGithubUser,
  githubClaims,
} from '@/__tests__/mocks/github-session';
import { POST } from '@/app/api/vault/entries/[id]/duplicate/route';

const getUserMock = vi.fn();
const getDashboardAccessForSessionMock = vi.fn();
const duplicateVaultEntryMock = vi.fn();
const revalidatePathMock = vi.fn();
const revalidateTagMock = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (path: string) => revalidatePathMock(path),
  revalidateTag: (tag: string, profile: { expire: number }) =>
    revalidateTagMock(tag, profile),
}));

vi.mock('@/lib/supabase/server', () => ({
  createDashboardServerSupabaseClient: async () => ({
    auth: {
      getUser: getUserMock,
      getClaims: async () => ({ data: { claims: githubClaims } }),
    },
  }),
}));

vi.mock('@/lib/account/dashboard-access', () => ({
  getDashboardAccessForSession: (identity: {
    githubUsername: string;
    email: string;
  }) => getDashboardAccessForSessionMock(identity),
}));

vi.mock('@/lib/vault/entries', () => ({
  duplicateVaultEntry: (input: object) => duplicateVaultEntryMock(input),
}));

describe('POST /api/vault/entries/[id]/duplicate', () => {
  beforeEach(() => {
    getUserMock.mockReset();
    getDashboardAccessForSessionMock.mockReset();
    duplicateVaultEntryMock.mockReset();
    revalidatePathMock.mockReset();
    revalidateTagMock.mockReset();
  });

  it('creates a draft duplicate for an active editor session', async () => {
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
    duplicateVaultEntryMock.mockResolvedValue({
      id: 'duplicate-id',
      slug: 'react/rendering-kopie',
    });

    const response = await POST(
      new NextRequest(
        'http://dashboard.mrbubbles.test:3004/api/vault/entries/entry-id/duplicate',
        {
          method: 'POST',
        }
      ),
      {
        params: Promise.resolve({
          id: 'entry-id',
        }),
      }
    );

    expect(response.status).toBe(201);
    expect(duplicateVaultEntryMock).toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledWith('/de/vault');
    expect(revalidatePathMock).toHaveBeenCalledWith('/en/vault');
    expect(revalidatePathMock).toHaveBeenCalledWith('/de/vault/entries');
    expect(revalidatePathMock).toHaveBeenCalledWith('/en/vault/entries');
    expect(revalidatePathMock).toHaveBeenCalledWith(
      '/de/vault/entries/entry-id'
    );
    expect(revalidatePathMock).toHaveBeenCalledWith(
      '/en/vault/entries/entry-id'
    );
    expect(revalidatePathMock).toHaveBeenCalledWith(
      '/de/vault/entries/duplicate-id'
    );
    expect(revalidatePathMock).toHaveBeenCalledWith(
      '/en/vault/entries/duplicate-id'
    );
    expect(revalidateTagMock).toHaveBeenCalledWith('dashboard:home', {
      expire: 0,
    });
    expect(revalidateTagMock).toHaveBeenCalledWith(
      `dashboard:profile:${githubClaims.sub}`,
      { expire: 0 }
    );
    expect(revalidateTagMock).toHaveBeenCalledWith(
      'dashboard:vault:entry:duplicate-id',
      { expire: 0 }
    );
  });
});
