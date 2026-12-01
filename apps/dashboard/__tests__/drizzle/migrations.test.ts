import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { readMigrationFiles } from 'drizzle-orm/migrator';
import { describe, expect, it } from 'vitest';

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
});
