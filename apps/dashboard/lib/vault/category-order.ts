import 'server-only';

import { asc, inArray, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';

import {
  categoryWriteFailure,
  lockCategoryPaths,
  updateCategoryPaths,
} from './category-paths';
import { withVault } from './database';

const identifier = z.string().min(1).max(128);
const batch = z
  .array(
    z.strictObject({
      parentId: identifier.nullable(),
      entries: z
        .array(
          z.strictObject({
            id: identifier,
            sourceParentId: identifier.optional(),
            sortOrder: z.int(),
            updatedAt: z.string().min(1).max(64),
          })
        )
        .max(999),
    })
  )
  .min(1)
  .max(999);

export type CategoryOrder = z.infer<typeof batch>;

/** Only explicitly moved children can leave their complete sibling group. */
export async function saveCategoryOrder(input: unknown) {
  const request = batch.safeParse(input);
  if (!request.success) return 'invalid';
  const groups = request.data;
  const parents = new Set(groups.map((group) => group.parentId));
  const next = groups.flatMap(({ parentId, entries }) =>
    entries.map((row, index) => ({ ...row, parentId, position: index + 1 }))
  );
  const moves = next.filter((item) => item.sourceParentId !== undefined);
  const affected = new Set(
    moves.flatMap((item) => [item.parentId, item.sourceParentId])
  );
  if (
    !next.length ||
    next.length > 9999 ||
    groups.some(
      (group) => group.entries.length < 2 && !affected.has(group.parentId)
    ) ||
    moves.some(
      (item) =>
        !item.parentId ||
        item.sourceParentId === item.parentId ||
        !parents.has(item.sourceParentId!)
    ) ||
    parents.size !== groups.length ||
    new Set(next.map((row) => row.id)).size !== next.length
  ) {
    return 'invalid';
  }

  try {
    return await withVault(async (tx, tables) => {
      const table = tables.vaultCategories;
      // Take the structural lock before any row locks, including a plain reorder.
      await lockCategoryPaths(tx, table, 'edit-tree');
      if (moves.length) {
        const ids = [...affected].filter((id) => id != null);
        const roots = await tx
          .select({ id: table.id, parentId: table.parentId })
          .from(table)
          .where(inArray(table.id, ids));
        if (
          roots.length !== ids.length ||
          roots.some((root) => root.parentId !== null)
        )
          return 'stale';
      }
      const parentIds = [...parents].filter((id) => id !== null);
      // Lock overlapping groups in a stable order before comparing the submitted snapshot.
      const current = await tx
        .select({
          id: table.id,
          parentId: table.parentId,
          sortOrder: table.sortOrder,
          updatedAt: table.updatedAt,
        })
        .from(table)
        .where(
          or(
            parents.has(null) ? isNull(table.parentId) : undefined,
            parentIds.length ? inArray(table.parentId, parentIds) : undefined
          )
        )
        .orderBy(asc(table.id))
        .for('update');

      const byId = new Map(current.map((item) => [item.id, item]));
      if (
        current.length !== next.length ||
        next.some((item) => {
          const row = byId.get(item.id);
          return (
            !row ||
            row.parentId !== (item.sourceParentId ?? item.parentId) ||
            row.sortOrder !== item.sortOrder ||
            row.updatedAt !== item.updatedAt
          );
        })
      )
        return 'stale';

      if (moves.length) {
        const targets = moves.map(
          ({ id, parentId }) => sql`when ${id} then ${parentId}::text`
        );
        const ids = moves.map((item) => item.id);
        await tx
          .update(table)
          .set({
            parentId: sql`case ${table.id} ${sql.join(targets, sql` `)} else ${table.parentId} end`,
            updatedAt: sql`now()`,
          })
          .where(inArray(table.id, ids));
        await updateCategoryPaths(tx, tables, ids);
      }
      const changed = next.filter((item) => item.position !== item.sortOrder);
      if (changed.length) {
        const positions = changed.map(
          ({ id, position }) => sql`when ${id} then ${position}::integer`
        );
        await tx
          .update(table)
          .set({
            sortOrder: sql`case ${table.id} ${sql.join(positions, sql` `)} else ${table.sortOrder} end`,
          })
          .where(
            inArray(
              table.id,
              changed.map((item) => item.id)
            )
          );
      }
      return 'saved' as const;
    });
  } catch (error) {
    const failure = categoryWriteFailure(error);
    if (failure === 'error') throw error;
    return failure;
  }
}
