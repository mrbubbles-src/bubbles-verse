import {
  DASHBOARD_CACHE_PROFILE,
  DASHBOARD_CACHE_TAGS,
} from '@/lib/cache/tags';
import { listVaultCategories } from '@/lib/vault/categories';
import { getRecentVaultActivity } from '@/lib/vault/recent-activity';

import { cacheLife, cacheTag } from 'next/cache';

import {
  buildVaultCategoryTree,
  getVaultCategoryOrder,
  vaultCategoryOptions,
} from './category-tree';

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
  categories: Awaited<ReturnType<typeof listVaultCategories>>;
  recentDrafts: VaultOverviewRecentEntry[];
  recentUpdates: VaultOverviewRecentEntry[];
};

export type VaultOverviewModel = {
  categories: ReturnType<typeof vaultCategoryOptions>;
  suggestions: ReadonlyMap<string | null, number>;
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
  const tree = buildVaultCategoryTree(
    input.categories.map((category) => ({ ...category, entryCount: 0 }))
  );
  return {
    categories: vaultCategoryOptions(tree),
    suggestions: getVaultCategoryOrder(tree).suggestions,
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
        label: input.categories.length === 1 ? 'Kategorie' : 'Kategorien',
        value: String(input.categories.length),
      },
    ],
    recentDrafts: input.recentDrafts.slice(0, 5),
    recentUpdates: input.recentUpdates.slice(0, 5),
  };
}

/**
 * Loads the complete overview model for the `/vault` landing page.
 *
 * @returns Dialog choices, editorial stats, and the latest Vault activity.
 */
export async function getVaultOverviewModel() {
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
    categories,
    recentDrafts: activity.recentDrafts,
    recentUpdates: activity.recentUpdates,
  });
}
