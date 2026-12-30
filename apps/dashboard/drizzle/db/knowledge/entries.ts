import type { PgSchema } from 'drizzle-orm/pg-core';

import { sql } from 'drizzle-orm';
import {
  check,
  customType,
  foreignKey,
  index,
  jsonb,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

import type { JsonValue } from '../schema';
import { defineSpaces, instant } from './spaces';

const searchTerms = customType<{ data: string }>({
  dataType: () => 'tsvector',
});

/** Internal knowledge has no public slug, publication status or website relation. */
export function defineKnowledge(scope: PgSchema) {
  const access = defineSpaces(scope);
  const { memberships, categories } = access;
  const items = scope
    .table(
      'knowledge_items',
      {
        id: uuid().primaryKey().defaultRandom(),
        spaceId: uuid().notNull(),
        authorMembershipId: uuid().notNull(),
        createdAt: instant().notNull().defaultNow(),
      },
      (t) => [
        unique('knowledge_item_identity').on(t.spaceId, t.id),
        foreignKey({
          name: 'knowledge_author_space',
          columns: [t.spaceId, t.authorMembershipId],
          foreignColumns: [memberships.spaceId, memberships.id],
        }),
      ]
    )
    .enableRLS();

  const revisions = scope
    .table(
      'knowledge_revisions',
      {
        id: uuid().primaryKey().defaultRandom(),
        spaceId: uuid().notNull(),
        itemId: uuid().notNull(),
        baseRevisionId: uuid(),
        categoryId: uuid(),
        createdByMembershipId: uuid().notNull(),
        title: text().notNull(),
        description: text().notNull().default(''),
        editorContent: jsonb().$type<JsonValue>().notNull(),
        serializedContent: text().notNull(),
        bodyTerms: searchTerms().generatedAlwaysAs(
          sql`to_tsvector('pg_catalog.simple'::regconfig,"serializedContent")`
        ),
        tags: text()
          .array()
          .notNull()
          .default(sql`'{}'::text[]`),
        sources: text()
          .array()
          .notNull()
          .default(sql`'{}'::text[]`),
        createdAt: instant().notNull().defaultNow(),
      },
      (t) => [
        unique('knowledge_revision_identity').on(t.spaceId, t.itemId, t.id),
        foreignKey({
          name: 'knowledge_revision_item',
          columns: [t.spaceId, t.itemId],
          foreignColumns: [items.spaceId, items.id],
        }),
        foreignKey({
          name: 'knowledge_revision_author',
          columns: [t.spaceId, t.createdByMembershipId],
          foreignColumns: [memberships.spaceId, memberships.id],
        }),
        foreignKey({
          name: 'knowledge_revision_category',
          columns: [t.spaceId, t.categoryId],
          foreignColumns: [categories.spaceId, categories.id],
        }),
        foreignKey({
          name: 'knowledge_revision_base',
          columns: [t.spaceId, t.itemId, t.baseRevisionId],
          foreignColumns: [t.spaceId, t.itemId, t.id],
        }),
        index('knowledge_revision_category_idx').on(t.spaceId, t.categoryId),
        check(
          'knowledge_revision_not_self',
          sql`${t.id} <> ${t.baseRevisionId}`
        ),
        check(
          'knowledge_revision_title',
          sql`length(btrim(${t.title})) between 1 and 200`
        ),
        check(
          'knowledge_revision_document',
          sql`jsonb_typeof(${t.editorContent}->'blocks') is not distinct from 'array'`
        ),
        check(
          'knowledge_revision_body',
          sql`length(btrim(${t.serializedContent})) > 0`
        ),
      ]
    )
    .enableRLS();

  // An absent pointer means draft or withdrawn. The revision history stays intact.
  const releases = scope
    .table(
      'knowledge_releases',
      {
        itemId: uuid().primaryKey(),
        spaceId: uuid().notNull(),
        revisionId: uuid().notNull(),
        releasedByMembershipId: uuid().notNull(),
        releasedAt: instant().notNull().defaultNow(),
      },
      (t) => [
        foreignKey({
          name: 'knowledge_release_revision',
          columns: [t.spaceId, t.itemId, t.revisionId],
          foreignColumns: [revisions.spaceId, revisions.itemId, revisions.id],
        }),
        foreignKey({
          name: 'knowledge_release_actor',
          columns: [t.spaceId, t.releasedByMembershipId],
          foreignColumns: [memberships.spaceId, memberships.id],
        }),
        index('knowledge_releases_space_idx').on(t.spaceId, t.itemId),
      ]
    )
    .enableRLS();
  return { ...access, items, revisions, releases };
}
