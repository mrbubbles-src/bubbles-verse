import type { VaultOverviewRecentEntry } from '@/lib/vault/overview';

import { formatDashboardDate } from '@/lib/dashboard/dates';
import {
  buildDashboardHomeModel,
  getDashboardHomeModel,
  getDashboardRoleLabel,
} from '@/lib/dashboard/home';
import { getDashboardProfileByAuthUserId } from '@/lib/profile/profile';
import { listVaultCategories } from '@/lib/vault/categories';
import { getVaultOverviewModel } from '@/lib/vault/overview';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const stage = vi.hoisted(() => vi.fn(() => 'development' as string | null));
vi.mock('@bubbles/database-access/environment', () => ({
  applicationStage: stage,
}));
vi.mock('@/lib/profile/profile', () => ({
  getDashboardProfileByAuthUserId: vi.fn(),
}));
vi.mock('@/lib/vault/categories', () => ({ listVaultCategories: vi.fn() }));
const query = vi.hoisted(() =>
  vi.fn<(sql: string, params: unknown[]) => Promise<{ rows: string[][] }>>()
);
const setRole = vi.hoisted(() => vi.fn());
vi.mock('@/drizzle/db', async () => {
  const tx = (await import('drizzle-orm/pg-proxy')).drizzle(query);
  return {
    db: {
      transaction: (run: (tx: unknown) => unknown) =>
        run({ select: tx.select.bind(tx), execute: setRole }),
    },
  };
});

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
  status: VaultOverviewRecentEntry['status']
): VaultOverviewRecentEntry {
  const id = String(index);
  const updatedAt = new Date(Date.UTC(2026, 3, 25 - index)).toISOString();
  return {
    id,
    title: `Entry ${id}`,
    slug: id,
    status,
    categoryId: 'guides',
    categoryLabel: 'Guides',
    updatedAt,
    updatedAtLabel: formatDashboardDate(updatedAt),
  };
}

function activityRows(
  entries: VaultOverviewRecentEntry[],
  drafts: number,
  published: number
) {
  query.mockResolvedValue({
    rows: entries.map((row) => [
      row.id,
      row.status,
      row.title,
      row.slug,
      row.updatedAt,
      row.categoryId,
      row.categoryLabel,
      String(row.status === 'draft' ? drafts : published),
    ]),
  });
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
    expect(query).not.toHaveBeenCalled();
    expect(setRole).not.toHaveBeenCalled();
    expect(listVaultCategories).not.toHaveBeenCalled();
  });

  it('keeps the home usable in previews without loading editorial content', async () => {
    stage.mockReturnValueOnce(null);
    vi.mocked(getDashboardProfileByAuthUserId).mockResolvedValue(null);
    const home = await getDashboardHomeModel({
      ...guestSession,
      accessEntry: { ...guestSession.accessEntry, userRole: 'editor' },
    });
    expect(home.recentDrafts).toEqual([]);
    expect(query).not.toHaveBeenCalled();
    expect(setRole).not.toHaveBeenCalled();
    expect(listVaultCategories).not.toHaveBeenCalled();
  });

  it('keeps both counts at zero for an empty library', async () => {
    activityRows([], 0, 0);
    vi.mocked(getDashboardProfileByAuthUserId).mockResolvedValue(null);
    const home = await getDashboardHomeModel({
      ...guestSession,
      accessEntry: { ...guestSession.accessEntry, userRole: 'editor' },
    });
    expect(home.appSummaries[0]).toMatchObject({
      draftCount: 0,
      publishedCount: 0,
    });
    expect(home.recentDrafts).toEqual([]);
    expect(home.recentUpdates).toEqual([]);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('uses the entry summary on home without loading the category list', async () => {
    vi.mocked(getDashboardProfileByAuthUserId).mockResolvedValue(null);
    activityRows(
      Array.from({ length: 6 }, (_, i) =>
        entry(i, i === 0 ? 'draft' : 'published')
      ),
      1,
      8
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
    expect(query).toHaveBeenCalledTimes(1);
    expect(setRole).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0]!;
    expect(sql).toContain('"coding_vault_dev"."content_items"');
    expect(sql).toContain('count(*) over (partition by');
    expect(sql).toContain('row_number() over');
    expect(sql).toContain('"position" <= $1');
    expect(params).toEqual([5]);
    expect(listVaultCategories).not.toHaveBeenCalled();
  });

  it.each(['home', 'vault'])(
    'shows older drafts behind five recent publications on %s',
    async (surface) => {
      const rows = Array.from({ length: 11 }, (_, i) =>
        entry(i, i < 5 ? 'published' : 'draft')
      );
      activityRows(rows.slice(0, 10), 6, 5);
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
      expect(query).toHaveBeenCalledTimes(1);
      expect(setRole).toHaveBeenCalledTimes(1);
    }
  );

  it.each([0, 2, 7])(
    'uses one entry query when all required drafts are already visible (%i available)',
    async (draftCount) => {
      const rows = Array.from({ length: 5 }, (_, i) =>
        entry(i, i < draftCount ? 'draft' : 'published')
      );
      activityRows(rows, draftCount, 5);
      vi.mocked(listVaultCategories).mockResolvedValue([]);

      const model = await getVaultOverviewModel();

      expect(model.recentDrafts).toEqual(
        rows.filter((row) => row.status === 'draft')
      );
      expect(query).toHaveBeenCalledTimes(1);
      expect(setRole).toHaveBeenCalledTimes(1);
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
