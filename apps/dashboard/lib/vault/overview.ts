import {
  DASHBOARD_CACHE_PROFILE,
  DASHBOARD_CACHE_TAGS,
} from '@/lib/cache/tags';
import { listVaultCategories } from '@/lib/vault/categories';
import { getRecentVaultActivity } from '@/lib/vault/recent-activity';

import { cacheLife, cacheTag } from 'next/cache';

export type VaultOverviewQuickAction = {
  label: string;
  href: string;
};

export type VaultOverviewStatusItem = {
  label: string;
  value: string;
};

export type VaultOverviewRecentEntry = {
  id: string;
  title: string;
  slug: string;
  status: 'draft' | 'published';
  categoryId: string;
  categoryLabel: string;
  updatedAt: string;
  updatedAtLabel: string;
};

type VaultOverviewInput = {
  draftEntries: number;
  publishedEntries: number;
  totalCategories: number;
  recentDrafts: VaultOverviewRecentEntry[];
  recentUpdates: VaultOverviewRecentEntry[];
};

export type VaultOverviewModel = {
  quickActions: VaultOverviewQuickAction[];
  statusItems: VaultOverviewStatusItem[];
  recentDrafts: VaultOverviewRecentEntry[];
  recentUpdates: VaultOverviewRecentEntry[];
};

/**
 * Shapes the first Vault landing page around the core editorial decisions.
 *
 * The model stays compact on purpose: one work queue, two creation actions,
 * and one slim status line are enough for this overview.
 *
 * @param input Raw query results for entries, categories, and recent updates.
 * @returns A UI-ready Vault overview model.
 */
export function buildVaultOverviewModel(
  input: VaultOverviewInput
): VaultOverviewModel {
  return {
    quickActions: [
      {
        label: 'Neuer Eintrag',
        href: '/vault/entries/new',
      },
      {
        label: 'Neue Kategorie',
        href: '/vault/categories',
      },
    ],
    statusItems: [
      {
        label: input.draftEntries === 1 ? 'Entwurf' : 'Entwürfe',
        value: String(input.draftEntries),
      },
      {
        label: 'Veröffentlicht',
        value: String(input.publishedEntries),
      },
      {
        label: input.totalCategories === 1 ? 'Kategorie' : 'Kategorien',
        value: String(input.totalCategories),
      },
    ],
    recentDrafts: input.recentDrafts.slice(0, 5),
    recentUpdates: input.recentUpdates.slice(0, 5),
  };
}

/**
 * Loads the complete overview model for the `/vault` landing page.
 *
 * @returns Quick actions, editorial stats, and the latest Vault activity.
 */
export async function getVaultOverviewModel(): Promise<VaultOverviewModel> {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(
    DASHBOARD_CACHE_TAGS.vaultOverview,
    DASHBOARD_CACHE_TAGS.vaultEntries,
    DASHBOARD_CACHE_TAGS.vaultCategories
  );

  const [categories, activity] = await Promise.all([
    listVaultCategories(),
    getRecentVaultActivity(),
  ]);
  return buildVaultOverviewModel({
    draftEntries: activity.draftCount,
    publishedEntries: activity.publishedCount,
    totalCategories: categories.length,
    recentDrafts: activity.recentDrafts,
    recentUpdates: activity.recentUpdates,
  });
}
