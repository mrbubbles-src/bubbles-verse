import type { AnyPgColumn, PgSchema } from 'drizzle-orm/pg-core';

import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

import type { JsonValue } from './schema';
import { appModules, contentStatus, profiles } from './schema';

// The same physical layout is used in each isolated namespace. Drizzle needs
// named exports for all tables so migration generation never depends on NODE_ENV.
function defineArticles(scope: PgSchema, type: 'vault_entry' | 'blog_post') {
  const contentItems = scope
    .table(
      'content_items',
      {
        id: text()
          .primaryKey()
          .default(sql`gen_random_uuid()`),
        appModuleId: text()
          .notNull()
          .references(() => appModules.id, { onDelete: 'restrict' }),
        contentType: text().notNull(),
        title: text().notNull(),
        slug: text().notNull(),
        description: text().notNull().default(''),
        status: contentStatus().notNull().default('draft'),
        editorContent: jsonb().$type<JsonValue>().notNull(),
        serializedContent: text().notNull().default(''),
        authorProfileId: text()
          .notNull()
          .references(() => profiles.id, { onDelete: 'restrict' }),
        createdByProfileId: text()
          .notNull()
          .references(() => profiles.id, { onDelete: 'restrict' }),
        updatedByProfileId: text()
          .notNull()
          .references(() => profiles.id, { onDelete: 'restrict' }),
        publishedAt: timestamp({ mode: 'string', precision: 3 }),
        createdAt: timestamp({ mode: 'string', precision: 3 })
          .defaultNow()
          .notNull(),
        updatedAt: timestamp({ mode: 'string', precision: 3 })
          .defaultNow()
          .notNull(),
      },
      (table) => ({
        contentTypeCheck: check(
          'content_type_check',
          type === 'vault_entry'
            ? sql`${table.contentType} = 'vault_entry'`
            : sql`${table.contentType} = 'blog_post'`
        ),
        appTypeSlugIdx: uniqueIndex('content_items_app_type_slug_idx').on(
          table.appModuleId,
          table.contentType,
          table.slug
        ),
        updatedAtIdx: index('content_items_updated_at_idx').on(table.updatedAt),
        statusUpdatedAtIdx: index('content_items_status_updated_at_idx').on(
          table.status,
          table.updatedAt
        ),
      })
    )
    .enableRLS();

  const contentItemTags = scope
    .table(
      'content_item_tags',
      {
        id: text()
          .primaryKey()
          .default(sql`gen_random_uuid()`),
        contentItemId: text()
          .notNull()
          .references(() => contentItems.id, { onDelete: 'cascade' }),
        tag: text().notNull(),
        createdAt: timestamp({ mode: 'string', precision: 3 })
          .defaultNow()
          .notNull(),
      },
      (table) => ({
        contentItemTagIdx: uniqueIndex(
          'content_item_tags_content_item_tag_idx'
        ).on(table.contentItemId, table.tag),
      })
    )
    .enableRLS();

  return { contentItems, contentItemTags };
}

function defineVault(scope: PgSchema) {
  const { contentItems, contentItemTags } = defineArticles(
    scope,
    'vault_entry'
  );
  const vaultCategories = scope
    .table(
      'vault_categories',
      {
        id: text()
          .primaryKey()
          .default(sql`gen_random_uuid()`),
        name: text().notNull(),
        slug: text().notNull(),
        description: text().notNull().default(''),
        iconKey: text(),
        parentId: text().references((): AnyPgColumn => vaultCategories.id, {
          onDelete: 'restrict',
        }),
        sortOrder: integer().notNull().default(0),
        createdAt: timestamp({ mode: 'string', precision: 3 })
          .defaultNow()
          .notNull(),
        updatedAt: timestamp({ mode: 'string', precision: 3 })
          .defaultNow()
          .notNull(),
      },
      (table) => ({
        slugIdx: uniqueIndex('vault_categories_slug_idx').on(table.slug),
        parentIcon: check(
          'vault_categories_parent_icon',
          sql`${table.iconKey} is null or ${table.parentId} is null`
        ),
      })
    )
    .enableRLS();

  const vaultEntries = scope
    .table('vault_entries', {
      contentItemId: text()
        .primaryKey()
        .references(() => contentItems.id, { onDelete: 'cascade' }),
      primaryCategoryId: text()
        .notNull()
        .references(() => vaultCategories.id, { onDelete: 'restrict' }),
      createdAt: timestamp({ mode: 'string', precision: 3 })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp({ mode: 'string', precision: 3 })
        .defaultNow()
        .notNull(),
    })
    .enableRLS();

  return { contentItems, contentItemTags, vaultCategories, vaultEntries };
}

export const vaultDevelopment = pgSchema('coding_vault_dev');
export const vaultProduction = pgSchema('coding_vault_prod');
export const blogDevelopment = pgSchema('blog_dev');
export const blogProduction = pgSchema('blog_prod');

export const vaultTables = {
  development: defineVault(vaultDevelopment),
  production: defineVault(vaultProduction),
} as const;

export type VaultTables = typeof vaultTables.development;

export const {
  contentItems: vaultDevItems,
  contentItemTags: vaultDevTags,
  vaultCategories: vaultDevCategories,
  vaultEntries: vaultDevEntries,
} = vaultTables.development;
export const {
  contentItems: vaultProdItems,
  contentItemTags: vaultProdTags,
  vaultCategories: vaultProdCategories,
  vaultEntries: vaultProdEntries,
} = vaultTables.production;
export const { contentItems: blogDevItems, contentItemTags: blogDevTags } =
  defineArticles(blogDevelopment, 'blog_post');
export const { contentItems: blogProdItems, contentItemTags: blogProdTags } =
  defineArticles(blogProduction, 'blog_post');
