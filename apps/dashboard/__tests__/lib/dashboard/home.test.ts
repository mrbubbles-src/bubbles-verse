import {
  buildDashboardHomeModel,
  getDashboardHomeModel,
  getDashboardRoleLabel,
} from '@/lib/dashboard/home';
import { getDashboardProfileByAuthUserId } from '@/lib/profile/profile';
import { listVaultCategories } from '@/lib/vault/categories';
import { getVaultEntries } from '@/lib/vault/entries';

import { describe, expect, it, vi } from 'vitest';

import { db } from '@/drizzle/db';

vi.mock('@/lib/profile/profile', () => ({
  getDashboardProfileByAuthUserId: vi.fn(),
}));
vi.mock('@/lib/vault/categories', () => ({ listVaultCategories: vi.fn() }));
vi.mock('@/lib/vault/entries', () => ({ getVaultEntries: vi.fn() }));
vi.mock('@/drizzle/db', () => ({ db: { select: vi.fn() } }));

describe('dashboard home model', () => {
  it('loads only profile data for a guest author on their first visit', async () => {
    vi.mocked(getDashboardProfileByAuthUserId).mockResolvedValue(null);
    const model = await getDashboardHomeModel({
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
    });
    expect(model.quickActions.map(({ href }) => href)).toEqual(['/profile']);
    expect(model.appSummaries).toEqual([]);
    expect(model.recentUpdates).toEqual([]);
    expect(getDashboardProfileByAuthUserId).toHaveBeenCalledWith('auth-guest');
    expect(getVaultEntries).not.toHaveBeenCalled();
    expect(listVaultCategories).not.toHaveBeenCalled();
    expect(db.select).not.toHaveBeenCalled();
  });

  it('builds role-aware quick actions and profile completion stats', () => {
    const model = buildDashboardHomeModel({
      identity: {
        displayName: 'Manuel Fahrenholz',
        githubUsername: 'mrbubbles-src',
        email: 'manuel.fahrenholz@mrbubbles-src.dev',
        role: 'owner',
        roleLabel: getDashboardRoleLabel('owner'),
      },
      recentItems: [
        {
          id: 'entry-1',
          title: 'One',
          appSlug: 'vault',
          status: 'draft',
          updatedAt: '2026-04-18T08:00:00.000Z',
        },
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
      draftCount: 1,
      publishedCount: 7,
      categoryCount: 5,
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
    expect(model.workspaceStats).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: 'Offene Entwürfe', value: '1' }),
        expect.objectContaining({ label: 'Veröffentlicht', value: '7' }),
        expect.objectContaining({ label: 'Kategorien', value: '5' }),
      ])
    );
    expect(model.workspaceStats).toHaveLength(3);
    expect(model.profileStatus.isComplete).toBe(false);
    expect(model.profileStatus.summary).toContain('Noch 1 Bereich');
    expect(model.recentDrafts).toHaveLength(1);
    expect(model.recentUpdates).toHaveLength(2);
  });
});
