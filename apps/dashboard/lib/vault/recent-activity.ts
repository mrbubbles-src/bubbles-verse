import {
  DASHBOARD_CACHE_PROFILE,
  DASHBOARD_CACHE_TAGS,
} from '@/lib/cache/tags';
import { getVaultEntries, getVaultEntryListSummary } from '@/lib/vault/entries';

import { cacheLife, cacheTag } from 'next/cache';

const recentPage = { query: '', categoryId: null, page: 1, pageSize: 5 };

/**
 * Loads the five most recently edited entries and drafts for both overviews.
 * Reuses the recent rows when they already contain every draft needed.
 */
export async function getRecentVaultActivity() {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(
    DASHBOARD_CACHE_TAGS.home,
    DASHBOARD_CACHE_TAGS.vaultOverview,
    DASHBOARD_CACHE_TAGS.vaultEntries,
    DASHBOARD_CACHE_TAGS.vaultCategories
  );

  const filters = { ...recentPage, status: 'all' } as const;
  const [recentUpdates, summary] = await Promise.all([
    getVaultEntries(filters),
    getVaultEntryListSummary(filters),
  ]);
  const visibleDrafts = recentUpdates.filter(
    (entry) => entry.status === 'draft'
  );
  const recentDrafts =
    visibleDrafts.length < Math.min(summary.draftEntries, recentPage.pageSize)
      ? await getVaultEntries({ ...recentPage, status: 'draft' })
      : visibleDrafts;

  return {
    recentDrafts,
    recentUpdates,
    draftCount: summary.draftEntries,
    publishedCount: summary.publishedEntries,
  };
}
