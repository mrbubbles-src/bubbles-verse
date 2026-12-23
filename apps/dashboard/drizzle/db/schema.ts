import { sql } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgEnum,
  pgSchema,
  pgTable,
  pgView,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export type JsonValue =
  string | number | boolean | null | JsonObject | JsonValue[];

export interface JsonObject {
  [key: string]: JsonValue;
}

export const contentStatus = pgEnum('content_status', ['draft', 'published']);

export const profileRole = pgEnum('profile_role', [
  'owner',
  'editor',
  'guest_author',
]);

export const socialPlatform = pgEnum('social_platform', [
  'website',
  'github',
  'linkedin',
  'twitter',
]);

const privateSchema = pgSchema('private');

export const appModules = pgTable(
  'app_modules',
  {
    id: text()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    slug: text().notNull(),
    name: text().notNull(),
    description: text().notNull().default(''),
    isActive: boolean().notNull().default(true),
    createdAt: timestamp({ mode: 'string', precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp({ mode: 'string', precision: 3 })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    slugIdx: uniqueIndex('app_modules_slug_idx').on(table.slug),
  })
);

export const profiles = pgTable(
  'profiles',
  {
    id: text()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    authUserId: text().notNull(),
    displayName: text().notNull(),
    slug: text().notNull(),
    email: text().notNull(),
    avatarUrl: text(),
    bio: text().notNull().default(''),
    role: profileRole().notNull().default('owner'),
    createdAt: timestamp({ mode: 'string', precision: 3 })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp({ mode: 'string', precision: 3 })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    authUserIdIdx: uniqueIndex('profiles_auth_user_id_idx').on(
      table.authUserId
    ),
    slugIdx: uniqueIndex('profiles_slug_idx').on(table.slug),
  })
);

export const profileSocialLinks = pgTable(
  'profile_social_links',
  {
    id: text()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    profileId: text()
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    platform: socialPlatform().notNull(),
    url: text().notNull(),
    label: text().notNull().default(''),
    sortOrder: integer().notNull().default(0),
    createdAt: timestamp({ mode: 'string', precision: 3 })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    profilePlatformIdx: uniqueIndex(
      'profile_social_links_profile_platform_idx'
    ).on(table.profileId, table.platform),
  })
);

/** Public author cards for profiles with at least one published content item. */
export const publishedAuthorProfiles = pgView('published_author_profiles', {
  id: text().notNull(),
  displayName: text().notNull(),
  slug: text().notNull(),
  avatarUrl: text(),
  bio: text().notNull(),
})
  .with({ securityBarrier: true, securityInvoker: true })
  .as(
    sql`select id, "displayName", slug, "avatarUrl", bio from private.published_author_cards`
  );

export const dashboardGithubAllowlist = privateSchema.table(
  'dashboard_github_allowlist',
  {
    githubUsername: text('github_username').notNull(),
    email: text().notNull(),
    note: text(),
    userRole: text('user_role').notNull().default('owner'),
    dashboardAccess: boolean('dashboard_access').notNull().default(true),
    createdAt: timestamp('created_at', { mode: 'string', withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    pk: primaryKey({
      name: 'dashboard_github_allowlist_pkey',
      columns: [table.githubUsername, table.email],
    }),
  })
);
