import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { readMigrationFiles } from 'drizzle-orm/migrator';
import { getViewConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';

import { publishedAuthorProfiles } from '@/drizzle/db/schema';

describe('dashboard database migrations', () => {
  it('discovers every SQL migration, including the row-level security policies', () => {
    const folder = join(process.cwd(), 'drizzle');
    const files = readdirSync(folder).filter((name) => name.endsWith('.sql'));
    const migrations = readMigrationFiles({ migrationsFolder: folder });

    expect(migrations).toHaveLength(files.length);
    expect(migrations.flatMap(({ sql }) => sql).join('\n')).toContain(
      'alter table "public"."content_items" enable row level security'
    );
  });

  it('exposes only the public author card fields through the typed view', () => {
    const view = getViewConfig(publishedAuthorProfiles);

    expect(view.with?.securityBarrier).toBe(true);
    expect(view.with?.securityInvoker).toBe(true);
    expect(Object.keys(view.selectedFields)).toEqual([
      'id',
      'displayName',
      'slug',
      'avatarUrl',
      'bio',
    ]);
  });

  it('replaces public profile reads without enabling new Data API access', () => {
    const migrations = readMigrationFiles({
      migrationsFolder: join(process.cwd(), 'drizzle'),
    });
    const migration = migrations.find(({ sql }) =>
      sql.some((statement) =>
        statement.includes('create view public.published_author_profiles')
      )
    );
    const statements = migration?.sql.map((statement) =>
      statement
        .replace(/--[^\n]*/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    );

    expect(statements).toEqual([
      'drop policy if exists "public read published author profiles" on public.profiles;',
      expect.stringContaining(
        'with (security_barrier = true) as ' +
          'select p.id, p."displayName", p.slug, p."avatarUrl", p.bio from public.profiles p ' +
          'where exists ( select 1 from public.content_items ci ' +
          'where ci."authorProfileId" = p.id and ci.status = \'published\' );'
      ),
      'revoke all on public.published_author_profiles from public, anon, authenticated;',
      expect.stringContaining(
        "foreach reader in array array['anon', 'authenticated'] loop " +
          "if has_table_privilege(reader, 'public.profiles', 'select') " +
          "and has_table_privilege(reader, 'public.content_items', 'select') then " +
          "execute format('grant select on public.published_author_profiles to %I', reader); end if;"
      ),
    ]);
  });

  it('limits the projection owner independently of API role grants', () => {
    const migrations = readMigrationFiles({
      migrationsFolder: join(process.cwd(), 'drizzle'),
    });
    const sql = migrations
      .find((entry) =>
        entry.sql.some((part) =>
          part.includes('create role bv_author_card_reader')
        )
      )
      ?.sql.join(' ')
      .replace(/\s+/gu, ' ');
    expect(sql).toContain(
      'create role bv_author_card_reader nologin noinherit'
    );
    expect(sql).toContain(
      'grant select (id,"displayName",slug,"avatarUrl",bio) on public.profiles to bv_author_card_reader'
    );
    expect(sql).toContain(
      'grant select ("authorProfileId",status) on public.content_items to bv_author_card_reader'
    );
    expect(sql).toContain(
      'alter view private.published_author_cards owner to bv_author_card_reader'
    );
    expect(sql).toContain(
      'revoke create on schema private from bv_author_card_reader'
    );
    expect(sql).toContain(
      'with (security_barrier = true, security_invoker = true)'
    );
    expect(sql).not.toContain('grant usage on schema private to anon');
  });
});
