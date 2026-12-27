import type { VaultEntryListItem } from '@/lib/vault/entries';

import {
  buildDashboardHomeModel,
  getDashboardHomeModel,
  getDashboardRoleLabel,
} from '@/lib/dashboard/home';
import { getDashboardProfileByAuthUserId } from '@/lib/profile/profile';
import { listVaultCategories } from '@/lib/vault/categories';
import { getVaultEntries, getVaultEntryListSummary } from '@/lib/vault/entries';
import { getVaultOverviewModel } from '@/lib/vault/overview';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { db } from '@/drizzle/db';

const stage = vi.hoisted(() => vi.fn(() => 'development' as string | null));
vi.mock('@bubbles/database-access/environment', () => ({
  applicationStage: stage,
}));
vi.mock('@/lib/profile/profile', () => ({
  getDashboardProfileByAuthUserId: vi.fn(),
}));
vi.mock('@/lib/vault/categories', () => ({ listVaultCategories: vi.fn() }));
vi.mock('@/lib/vault/entries', () => ({
  getVaultEntries: vi.fn(),
  getVaultEntryListSummary: vi.fn(),
}));
vi.mock('@/drizzle/db', () => ({ db: { select: vi.fn() } }));

const guestSession = {
  user: {
    id: 'auth-guest',
    aud: 'authenticated',
    created_at: '2026-01-01',
    app_metadata: {},
    user_metadata: {},
  },
  githubUsername: 'guest',
  accessEntry: {
    githubUsername: 'guest',
    email: 'guest@example.test',
    note: null,
    userRole: 'guest_author',
    dashboardAccess: true,
    createdAt: '2026-01-01',
  },
};

/** Builds a Vault list fixture in most-recent-first order. */
function entry(
  index: number,
  status: VaultEntryListItem['status']
): VaultEntryListItem {
  const id = String(index);
  return {
    id,
    title: `Entry ${id}`,
    slug: id,
    description: '',
    status,
    categoryId: 'guides',
    tags: ['React', 'HTML'],
    categoryLabel: 'Guides',
    updatedAt: new Date(Date.UTC(2026, 3, 25 - index)).toISOString(),
    updatedAtLabel: id,
    previewHref: null,
  };
}

describe('dashboard home model', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('loads only profile data for a guest author on their first visit', async () => {
    vi.mocked(getDashboardProfileByAuthUserId).mockResolvedValue(null);
    const model = await getDashboardHomeModel(guestSession);
    expect(model.quickActions.map(({ href }) => href)).toEqual(['/profile']);
    expect(model.appSummaries).toEqual([]);
    expect(model.recentUpdates).toEqual([]);
    expect(getDashboardProfileByAuthUserId).toHaveBeenCalledWith('auth-guest');
    expect(getVaultEntries).not.toHaveBeenCalled();
    expect(getVaultEntryListSummary).not.toHaveBeenCalled();
    expect(listVaultCategories).not.toHaveBeenCalled();
    expect(db.select).not.toHaveBeenCalled();
  });

  it('keeps the home usable in previews without loading editorial content', async () => {
    stage.mockReturnValueOnce(null);
    vi.mocked(getDashboardProfileByAuthUserId).mockResolvedValue(null);
    const home = await getDashboardHomeModel({
      ...guestSession,
      accessEntry: { ...guestSession.accessEntry, userRole: 'editor' },
    });
    expect(home.recentDrafts).toEqual([]);
    expect(getVaultEntries).not.toHaveBeenCalled();
    expect(listVaultCategories).not.toHaveBeenCalled();
  });

  it('uses the entry summary on home without loading the category list', async () => {
    vi.mocked(getDashboardProfileByAuthUserId).mockResolvedValue(null);
    vi.mocked(getVaultEntryListSummary).mockResolvedValue({
      totalEntries: 9,
      draftEntries: 1,
      publishedEntries: 8,
    });
    vi.mocked(getVaultEntries).mockResolvedValue(
      Array.from({ length: 5 }, (_, i) =>
        entry(i, i === 0 ? 'draft' : 'published')
      )
    );
    vi.mocked(listVaultCategories).mockResolvedValue([]);

    const home = await getDashboardHomeModel({
      ...guestSession,
      accessEntry: { ...guestSession.accessEntry, userRole: 'owner' },
    });

    expect(home.appSummaries).toEqual([
      {
        appSlug: 'vault',
        appName: 'Coding Vault',
        draftCount: 1,
        publishedCount: 8,
      },
    ]);
    expect(getVaultEntryListSummary).toHaveBeenCalledTimes(1);
    expect(listVaultCategories).not.toHaveBeenCalled();
  });

  it.each(['home', 'vault'])(
    'shows older drafts behind five recent publications on %s',
    async (surface) => {
      const rows = Array.from({ length: 11 }, (_, i) =>
        entry(i, i < 5 ? 'published' : 'draft')
      );
      vi.mocked(getVaultEntryListSummary).mockResolvedValue({
        totalEntries: 11,
        draftEntries: 6,
        publishedEntries: 5,
      });
      vi.mocked(getVaultEntries).mockImplementation(async (filters) =>
        rows
          .filter(
            (row) => filters?.status === 'all' || row.status === filters?.status
          )
          .slice(0, filters?.pageSize)
      );
      vi.mocked(getDashboardProfileByAuthUserId).mockResolvedValue(null);
      vi.mocked(listVaultCategories).mockResolvedValue([]);

      const model =
        surface === 'home'
          ? await getDashboardHomeModel({
              ...guestSession,
              accessEntry: { ...guestSession.accessEntry, userRole: 'editor' },
            })
          : await getVaultOverviewModel();

      expect(model.recentDrafts.map(({ id }) => id)).toEqual([
        '5',
        '6',
        '7',
        '8',
        '9',
      ]);
      expect(model.recentUpdates.map(({ id }) => id)).toEqual([
        '0',
        '1',
        '2',
        '3',
        '4',
      ]);
      expect(listVaultCategories).toHaveBeenCalledTimes(
        surface === 'home' ? 0 : 1
      );
      expect(getVaultEntries).toHaveBeenCalledTimes(2);
      expect(getVaultEntries).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'draft', page: 1, pageSize: 5 })
      );
    }
  );

  it.each([0, 2, 7])(
    'uses one entry query when all required drafts are already visible (%i available)',
    async (draftCount) => {
      const rows = Array.from({ length: 5 }, (_, i) =>
        entry(i, i < draftCount ? 'draft' : 'published')
      );
      vi.mocked(getVaultEntryListSummary).mockResolvedValue({
        draftEntries: draftCount,
        publishedEntries: 5,
        totalEntries: draftCount + 5,
      });
      vi.mocked(getVaultEntries).mockResolvedValue(rows);
      vi.mocked(listVaultCategories).mockResolvedValue([]);

      const model = await getVaultOverviewModel();

      expect(model.recentDrafts).toEqual(
        rows.filter((row) => row.status === 'draft')
      );
      expect(getVaultEntries).toHaveBeenCalledTimes(1);
    }
  );

  it('builds role-aware quick actions and profile completion stats', () => {
    const draft = {
      id: 'entry-1',
      title: 'One',
      appSlug: 'vault',
      status: 'draft' as const,
      updatedAt: '2026-04-18T08:00:00.000Z',
    };

    const model = buildDashboardHomeModel({
      identity: {
        displayName: 'Manuel Fahrenholz',
        githubUsername: 'mrbubbles-src',
        email: 'manuel.fahrenholz@mrbubbles-src.dev',
        role: 'owner',
        roleLabel: getDashboardRoleLabel('owner'),
      },
      recentDrafts: [draft],
      recentUpdates: [
        draft,
        {
          id: 'entry-2',
          title: 'Two',
          appSlug: 'vault',
          status: 'published',
          updatedAt: '2026-04-18T09:00:00.000Z',
        },
      ],
      appSummaries: [
        {
          appSlug: 'vault',
          appName: 'Coding Vault',
          draftCount: 1,
          publishedCount: 7,
        },
      ],
      profileStatus: {
        slug: 'manuel-fahrenholz',
        bioComplete: true,
        avatarComplete: false,
        socialLinkCount: 1,
      },
    });

    expect(model.quickActions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ href: '/profile' }),
        expect.objectContaining({ href: '/vault/entries/new' }),
        expect.objectContaining({ href: '/vault/entries' }),
        expect.objectContaining({ href: '/vault/categories' }),
        expect.objectContaining({ href: '/account' }),
      ])
    );
    expect(model.greetingName).toBe('Manuel');
    expect(model.appSummaries).toEqual([
      {
        appSlug: 'vault',
        appName: 'Coding Vault',
        draftCount: 1,
        publishedCount: 7,
      },
    ]);
    expect(model.profileStatus.isComplete).toBe(false);
    expect(model.profileStatus.summary).toContain('Noch 1 Bereich');
    expect(model.recentDrafts).toHaveLength(1);
    expect(model.recentUpdates).toHaveLength(2);
  });
});
