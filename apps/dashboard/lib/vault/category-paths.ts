import 'server-only';

import type { VaultTables } from '@/drizzle/db/editorial';

import { sql } from 'drizzle-orm';

import type { VaultTransaction } from './database';

// Take the lock before the first path lookup. Writers in different Vault
// schemas never meet. Ordinary readers need no lock beyond their SELECT.
export async function lockCategoryPaths(
  tx: VaultTransaction,
  categories: VaultTables['vaultCategories'],
  mode: 'edit-tree' | 'write-post'
) {
  await tx.execute(
    mode === 'edit-tree'
      ? sql`lock table ${categories} in share row exclusive mode`
      : sql`lock table ${categories} in share mode`
  );
}

class PathConflict extends Error {}

/** Called after editing the tree, inside the same transaction. The unique index
 * protects against collisions with any existing post, including hidden drafts. */
export async function updateCategoryPaths(
  tx: VaultTransaction,
  { contentItems, vaultEntries, vaultCategories }: VaultTables,
  ids: string[]
) {
  if (!ids.length) return;
  const targets = sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `
  );
  const invalid = await tx.execute(sql`
    with paths as (
      select c.id, concat_ws('/', parent.slug, k.slug, regexp_replace(c.slug, '^.*/', '')) as slug
      from ${vaultCategories} k
      left join ${vaultCategories} parent on parent.id = k."parentId"
      join ${vaultEntries} v on v."primaryCategoryId" = k.id
      join ${contentItems} c on c.id = v."contentItemId"
      where k.id in (${targets}) or k."parentId" in (${targets})
    ), moved as (
      update ${contentItems} as item set slug = paths.slug
      from paths where item.id = paths.id and item.slug <> paths.slug
      returning item.slug
    )
    select 1 from moved where length(slug) > 240
      or slug !~ '^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*){1,2}$'
    limit 1
  `);
  if (invalid.length) throw new PathConflict();
}

export function categoryWriteFailure(error: unknown) {
  if (error instanceof PathConflict) return 'path-conflict';
  // Drizzle wraps the driver error in a query error.
  const cause = error instanceof Error && error.cause ? error.cause : error;
  if (
    typeof cause === 'object' &&
    cause &&
    'code' in cause &&
    cause.code === '23505'
  ) {
    return 'constraint_name' in cause &&
      cause.constraint_name === 'vault_categories_slug_idx'
      ? 'duplicate'
      : 'path-conflict';
  }
  return 'error';
}
