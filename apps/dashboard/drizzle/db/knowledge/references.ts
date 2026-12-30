import type { PgSchema } from 'drizzle-orm/pg-core';

import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { definePublications } from './publications';
import { instant } from './spaces';

/** Links belong to the private revision. A public deletion must never depend on private rows. */
export function defineReferences(scope: PgSchema) {
  const base = definePublications(scope);
  const { revisions, memberships } = base;
  const references = scope
    .table(
      'knowledge_references',
      {
        id: uuid().defaultRandom().primaryKey(),
        spaceId: uuid().notNull(),
        itemId: uuid().notNull(),
        revisionId: uuid().notNull(),
        publicItemId: text().notNull(),
        publicRevisionId: text().notNull(),
        linkedByMembershipId: uuid().notNull(),
        linkedAt: instant().notNull().defaultNow(),
        removedByMembershipId: uuid(),
        removedAt: instant(),
      },
      (t) => [
        foreignKey({
          name: 'reference_private_revision',
          columns: [t.spaceId, t.itemId, t.revisionId],
          foreignColumns: [revisions.spaceId, revisions.itemId, revisions.id],
        }),
        foreignKey({
          name: 'reference_creator_space',
          columns: [t.spaceId, t.linkedByMembershipId],
          foreignColumns: [memberships.spaceId, memberships.id],
        }),
        foreignKey({
          name: 'reference_remover_space',
          columns: [t.spaceId, t.removedByMembershipId],
          foreignColumns: [memberships.spaceId, memberships.id],
        }),
        uniqueIndex('reference_live_pair')
          .on(t.spaceId, t.itemId, t.publicItemId)
          .where(sql`${t.removedAt} is null`),
        check(
          'reference_public_version',
          sql`length(${t.publicItemId}) between 1 and 200 and ${t.publicRevisionId} ~ '^[0-9a-f]{64}$'`
        ),
        check(
          'reference_removal',
          sql`(${t.removedAt} is null)=(${t.removedByMembershipId} is null)`
        ),
      ]
    )
    .enableRLS();
  return { ...base, references };
}
