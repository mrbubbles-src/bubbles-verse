import type { PgSchema } from 'drizzle-orm/pg-core';

import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  integer,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const spaceActions = [
  'read',
  'suggest',
  'edit',
  'review',
  'release_internal',
] as const;
export type SpaceAction = (typeof spaceActions)[number];

export const instant = () =>
  timestamp({ mode: 'string', withTimezone: true, precision: 3 });

/** Bind to the verified account, never the editable author profile or login name. */
function identity() {
  return {
    authUserId: uuid().notNull(),
    githubProviderId: text().notNull(),
  };
}

export function defineSpaces(scope: PgSchema) {
  // Provisioned deliberately per environment. No existing Dashboard role implies ownership.
  const owner = scope
    .table(
      'knowledge_owner',
      {
        singleton: boolean().primaryKey().default(true),
        ...identity(),
      },
      (t) => [
        check('knowledge_single_owner', sql`${t.singleton}`),
        check(
          'knowledge_owner_provider',
          sql`${t.githubProviderId} ~ '^[1-9][0-9]*$'`
        ),
      ]
    )
    .enableRLS();

  const spaces = scope
    .table(
      'knowledge_spaces',
      {
        id: uuid().primaryKey().defaultRandom(),
        name: text().notNull(),
        createdAt: instant().notNull().defaultNow(),
        archivedAt: instant(),
      },
      (t) => [
        check(
          'knowledge_space_name',
          sql`length(btrim(${t.name})) between 1 and 120 and btrim(${t.name}) = ${t.name}`
        ),
        uniqueIndex('knowledge_space_name_idx')
          .on(sql`lower(${t.name})`)
          .where(sql`${t.archivedAt} is null`),
      ]
    )
    .enableRLS();

  const categories = scope
    .table(
      'space_categories',
      {
        id: uuid().primaryKey().defaultRandom(),
        spaceId: uuid()
          .notNull()
          .references(() => spaces.id),
        name: text().notNull(),
        sortOrder: integer().notNull().default(0),
        parentId: uuid(),
        // Include root status in the foreign key. Concurrent moves cannot add a third level.
        isRoot: boolean().generatedAlwaysAs(sql`"parentId" is null`),
        requiresRoot: boolean().generatedAlwaysAs(sql`true`),
      },
      (t) => [
        unique('space_category_identity').on(t.spaceId, t.id),
        unique('space_category_root').on(t.spaceId, t.id, t.isRoot),
        foreignKey({
          name: 'space_category_parent',
          columns: [t.spaceId, t.parentId, t.requiresRoot],
          foreignColumns: [t.spaceId, t.id, t.isRoot],
        }),
        check(
          'space_category_name',
          sql`length(btrim(${t.name})) between 1 and 120 and btrim(${t.name}) = ${t.name}`
        ),
        check('space_category_position', sql`${t.sortOrder} >= 0`),
        uniqueIndex('space_root_name_idx')
          .on(t.spaceId, sql`lower(${t.name})`)
          .where(sql`${t.parentId} is null`),
        uniqueIndex('space_child_name_idx')
          .on(t.spaceId, t.parentId, sql`lower(${t.name})`)
          .where(sql`${t.parentId} is not null`),
      ]
    )
    .enableRLS();

  const memberships = scope
    .table(
      'space_memberships',
      {
        id: uuid().primaryKey().defaultRandom(),
        spaceId: uuid()
          .notNull()
          .references(() => spaces.id),
        ...identity(),
        createdAt: instant().notNull().defaultNow(),
        revokedAt: instant(),
      },
      (t) => [
        check(
          'space_member_provider',
          sql`${t.githubProviderId} ~ '^[1-9][0-9]*$'`
        ),
        unique('space_membership_identity').on(t.spaceId, t.id),
        uniqueIndex('space_active_member_idx')
          .on(t.authUserId, t.spaceId)
          .where(sql`${t.revokedAt} is null`),
      ]
    )
    .enableRLS();

  const grants = scope
    .table(
      'space_grants',
      {
        membershipId: uuid()
          .notNull()
          .references(() => memberships.id),
        action: text({ enum: spaceActions }).notNull(),
      },
      (t) => [
        primaryKey({ columns: [t.membershipId, t.action] }),
        check(
          'space_grant_action',
          sql`${t.action} in ('read','suggest','edit','review','release_internal')`
        ),
      ]
    )
    .enableRLS();
  return { owner, spaces, categories, memberships, grants };
}
