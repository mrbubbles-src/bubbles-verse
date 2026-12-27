import 'server-only';

import type { CategoryIconKey } from '@bubbles/ui/lib/category-icons';

import { eq, or, sql } from 'drizzle-orm';

import type { VaultCategoryFormValues } from './categories';
import type { VaultCategoryFeedbackStatus } from './category-feedback';
import {
  categoryWriteFailure,
  lockCategoryPaths,
  updateCategoryPaths,
} from './category-paths';
import { canReparentCategory } from './category-tree';
import { withVault } from './database';

type Change = VaultCategoryFormValues & { iconKey?: CategoryIconKey | null };

export async function writeCategory(
  input: Change,
  previous?: { updatedAt: string; sortOrder: string }
): Promise<VaultCategoryFeedbackStatus> {
  const { id, name, slug, description, parentId, sortOrder, iconKey } = input;
  const icons = process.env.NEXT_PUBLIC_VAULT_CATEGORY_ICONS_ENABLED === '1';
  if (
    !slug ||
    (parentId && parentId === id) ||
    (iconKey && (!icons || parentId))
  )
    return 'invalid';
  try {
    return await withVault(async (tx, tables) => {
      const table = tables.vaultCategories;
      await lockCategoryPaths(tx, table, 'edit-tree');
      const rows =
        id || parentId
          ? await tx
              .select({
                id: table.id,
                parentId: table.parentId,
                slug: table.slug,
                updatedAt: table.updatedAt,
                sortOrder: table.sortOrder,
              })
              .from(table)
              .where(
                or(
                  id ? eq(table.id, id) : undefined,
                  parentId ? eq(table.id, parentId) : undefined,
                  parentId && id ? eq(table.parentId, id) : undefined
                )
              )
          : [];
      const current = rows.find((row) => row.id === id);
      if (
        id &&
        (!current ||
          current.updatedAt !== previous?.updatedAt ||
          String(current.sortOrder) !== previous.sortOrder)
      )
        return 'stale';
      if (parentId) {
        const parent = rows.find((row) => row.id === parentId);
        if (
          !parent ||
          !canReparentCategory({
            nextParentDepth: parent.parentId ? 1 : 0,
            hasChildren: rows.some((row) => row.parentId === id),
          })
        )
          return 'protected';
      }
      const fields = { name, slug, description, parentId, sortOrder };
      if (!current) {
        if (icons) await tx.insert(table).values({ ...fields, iconKey });
        else {
          // A Drizzle insert would include the new column even when its value is omitted.
          await tx.execute(sql`insert into ${table} (name,slug,description,"parentId","sortOrder")
            values (${name},${slug},${description},${parentId},${sortOrder})`);
        }
        return 'created';
      }
      await tx
        .update(table)
        .set({
          ...fields,
          iconKey: icons ? (parentId ? null : iconKey) : undefined,
          updatedAt: sql`now()`,
        })
        .where(eq(table.id, current.id));
      if (current.slug !== slug || current.parentId !== parentId) {
        await updateCategoryPaths(tx, tables, [current.id]);
      }
      return 'updated';
    });
  } catch (error) {
    return categoryWriteFailure(error);
  }
}
