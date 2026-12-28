import {
  DASHBOARD_CACHE_PROFILE,
  DASHBOARD_CACHE_TAGS,
} from '@/lib/cache/tags';
import { formatDashboardDate } from '@/lib/dashboard/dates';
import { withVault } from '@/lib/vault/database';

import { cacheLife, cacheTag } from 'next/cache';

import { desc, eq, lte, sql } from 'drizzle-orm';

const pageSize = 5;

/** One snapshot for both queues and totals. The five newest entries overall
 * must be among the five newest of each status, even if all are published. */
export async function getRecentVaultActivity() {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(
    DASHBOARD_CACHE_TAGS.home,
    DASHBOARD_CACHE_TAGS.vaultOverview,
    DASHBOARD_CACHE_TAGS.vaultEntries,
    DASHBOARD_CACHE_TAGS.vaultCategories
  );

  const rows = await withVault(async (tx, tables) => {
    const {
      contentItems: items,
      vaultEntries: entries,
      vaultCategories: categories,
    } = tables;
    const ranked = tx
      .select({
        id: items.id,
        status: items.status,
        title: items.title,
        slug: items.slug,
        updatedAt: items.updatedAt,
        categoryId: entries.primaryCategoryId,
        total: sql<number>`count(*) over (partition by ${items.status})`
          .mapWith(Number)
          .as('total'),
        position: sql<number>`row_number() over (
          partition by ${items.status} order by ${items.updatedAt} desc, ${items.id}
        )`.as('position'),
      })
      .from(items)
      .innerJoin(entries, eq(items.id, entries.contentItemId))
      .as('ranked');

    return tx
      .select({
        id: ranked.id,
        status: ranked.status,
        title: ranked.title,
        slug: ranked.slug,
        updatedAt: ranked.updatedAt,
        categoryId: ranked.categoryId,
        categoryLabel: categories.name,
        total: ranked.total,
      })
      .from(ranked)
      .innerJoin(categories, eq(categories.id, ranked.categoryId))
      .where(lte(ranked.position, pageSize))
      .orderBy(desc(ranked.updatedAt), ranked.id);
  });

  const counts = { draft: 0, published: 0 };
  const recent = [];
  for (const { total, ...row } of rows) {
    counts[row.status] = total;
    recent.push({ ...row, updatedAtLabel: formatDashboardDate(row.updatedAt) });
  }
  return {
    recentDrafts: recent.filter((entry) => entry.status === 'draft'),
    recentUpdates: recent.slice(0, pageSize),
    draftCount: counts.draft,
    publishedCount: counts.published,
  };
}
