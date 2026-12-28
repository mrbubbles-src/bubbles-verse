import {
  DASHBOARD_CACHE_PROFILE,
  DASHBOARD_CACHE_TAGS,
} from '@/lib/cache/tags';
import {
  ensureDashboardProfile,
  getDashboardProfileByAuthUserId,
} from '@/lib/profile/profile';

import { cacheLife, cacheTag } from 'next/cache';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() =>
  vi.fn<(sql: string, params: unknown[]) => Promise<{ rows: string[][] }>>()
);
vi.mock('@/drizzle/db', async () => ({
  db: (await import('drizzle-orm/pg-proxy')).drizzle(query),
}));

const identity = {
  user: {
    id: 'auth-1',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01',
  },
  githubUsername: 'author',
  accessEntry: {
    githubUsername: 'author',
    email: 'author@example.test',
    note: null,
    userRole: 'editor',
    dashboardAccess: true,
    createdAt: '2026-01-01',
  },
};
// Ordered columns returned by Postgres for an existing profile, including manual edits.
const profileRow = [
  'profile-1',
  'auth-1',
  'Edited Name',
  'author',
  'author@example.test',
  '',
  'Edited bio',
  'editor',
  '2026-01-01',
  '2026-01-01',
];

describe('dashboard profile bootstrap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query.mockReset();
  });

  it('lets a missing profile expire immediately and caches a subsequently present profile', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({
      rows: [['profile-1', 'Name', 'author', 'Bio', '', '2']],
    });
    await expect(getDashboardProfileByAuthUserId('auth-1')).resolves.toBeNull();
    expect(cacheLife).toHaveBeenLastCalledWith({
      stale: 0,
      revalidate: 0,
      expire: 0,
    });
    await expect(
      getDashboardProfileByAuthUserId('auth-1')
    ).resolves.toMatchObject({
      id: 'profile-1',
      displayName: 'Name',
      socialLinkCount: 2,
    });
    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[1]?.[0]).toContain(
      '"profile_social_links"."profileId" = "profiles"."id"'
    );
    expect(query.mock.calls[1]?.[1]).toEqual(['auth-1', 1]);
    expect(cacheLife).toHaveBeenLastCalledWith(DASHBOARD_CACHE_PROFILE);
    expect(cacheTag).toHaveBeenCalledWith(
      DASHBOARD_CACHE_TAGS.profile('auth-1')
    );
  });

  it('returns the saved row to both callers when first visits overlap', async () => {
    query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [profileRow] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [profileRow] });
    const [first, second] = await Promise.all([
      ensureDashboardProfile(identity),
      ensureDashboardProfile(identity),
    ]);
    expect(first).toMatchObject({
      id: 'profile-1',
      displayName: 'Edited Name',
      bio: 'Edited bio',
    });
    expect(second).toEqual(first);
    const inserts = query.mock.calls.filter(([sql]) =>
      sql.startsWith('insert')
    );
    expect(inserts).toHaveLength(2);
    expect(inserts[0]?.[0]).toMatch(
      /on conflict\s*\("authUserId"\) do nothing/
    );
    const [winnerQuery, params] = query.mock.calls.at(-1)!;
    expect(winnerQuery).toContain('where "profiles"."authUserId" = $1');
    expect(params[0]).toBe(identity.user.id);
    expect(cacheLife).not.toHaveBeenCalled();
  });

  it('reuses an existing profile without writing or consulting a persistent cache', async () => {
    query.mockResolvedValueOnce({ rows: [profileRow] });
    await expect(ensureDashboardProfile(identity)).resolves.toMatchObject({
      id: 'profile-1',
      bio: 'Edited bio',
    });
    expect(query).toHaveBeenCalledTimes(1);
    expect(cacheLife).not.toHaveBeenCalled();
  });
});
