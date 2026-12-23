import { NextRequest } from 'next/server';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createGithubUser,
  githubClaims,
} from '@/__tests__/mocks/github-session';
import { DELETE, PATCH } from '@/app/api/vault/entries/[id]/route';

const getUserMock = vi.fn();
const getDashboardAccessForSessionMock = vi.fn();
const deleteVaultEntryMock = vi.fn();
const parseUpdateVaultEntryRequestMock = vi.fn();
const updateVaultEntryMock = vi.fn();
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
  deleteVaultEntry: (id: string) => deleteVaultEntryMock(id),
  parseUpdateVaultEntryRequest: (value: object) =>
    parseUpdateVaultEntryRequestMock(value),
  updateVaultEntry: (input: object) => updateVaultEntryMock(input),
}));

describe('PATCH /api/vault/entries/[id]', () => {
  beforeEach(() => {
    getUserMock.mockReset();
    getDashboardAccessForSessionMock.mockReset();
    deleteVaultEntryMock.mockReset();
    parseUpdateVaultEntryRequestMock.mockReset();
    updateVaultEntryMock.mockReset();
    revalidatePathMock.mockReset();
    revalidateTagMock.mockReset();
  });

  it('updates a vault entry for an active editor session', async () => {
    const requestBody = {
      title: 'React Rendering',
      slug: 'react/rendering',
      description: 'Alles rund um Rendering.',
      tags: ['react'],
      status: 'published',
      editorContent: {
        blocks: [],
      },
      serializedContent: '# React Rendering',
      primaryCategoryId: 'category-id',
    };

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
    parseUpdateVaultEntryRequestMock.mockReturnValue({
      success: true,
      data: requestBody,
    });
    updateVaultEntryMock.mockResolvedValue({
      id: 'entry-id',
      slug: 'react/rendering',
    });

    const response = await PATCH(
      new NextRequest(
        'http://dashboard.mrbubbles.test:3004/api/vault/entries/entry-id',
        {
          method: 'PATCH',
          body: JSON.stringify(requestBody),
        }
      ),
      {
        params: Promise.resolve({
          id: 'entry-id',
        }),
      }
    );

    expect(response.status).toBe(200);
    expect(updateVaultEntryMock).toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledWith('/de/vault/entries');
    expect(revalidatePathMock).toHaveBeenCalledWith('/en/vault/entries');
    expect(revalidatePathMock).toHaveBeenCalledWith(
      '/de/vault/entries/entry-id'
    );
    expect(revalidatePathMock).toHaveBeenCalledWith(
      '/en/vault/entries/entry-id'
    );
    expect(revalidateTagMock).toHaveBeenCalledWith('dashboard:home', {
      expire: 0,
    });
    expect(revalidateTagMock).toHaveBeenCalledWith(
      `dashboard:profile:${githubClaims.sub}`,
      { expire: 0 }
    );
    expect(revalidateTagMock).toHaveBeenCalledWith(
      'dashboard:vault:entry:entry-id',
      { expire: 0 }
    );
  });

  it('deletes a vault entry for an active editor session', async () => {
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
    deleteVaultEntryMock.mockResolvedValue(true);

    const response = await DELETE(
      new NextRequest(
        'http://dashboard.mrbubbles.test:3004/api/vault/entries/entry-id',
        {
          method: 'DELETE',
        }
      ),
      {
        params: Promise.resolve({
          id: 'entry-id',
        }),
      }
    );

    expect(response.status).toBe(204);
    expect(deleteVaultEntryMock).toHaveBeenCalledWith('entry-id');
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
    expect(revalidateTagMock).toHaveBeenCalledWith('dashboard:home', {
      expire: 0,
    });
    expect(revalidateTagMock).toHaveBeenCalledWith(
      'dashboard:vault:entry:entry-id',
      { expire: 0 }
    );
  });
});
