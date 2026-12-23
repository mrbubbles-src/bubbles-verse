import { readMigrationFiles } from 'drizzle-orm/migrator';
import { describe, expect, it } from 'vitest';

import { checkHistory } from '../../scripts/check-migrations.mjs';

const files = readMigrationFiles({ migrationsFolder: './drizzle' });
const rows = files.map((file) => ({
  hash: file.hash,
  created_at: String(file.folderMillis),
}));
const comment =
  'Dashboard only. State through 0010 verified against a clean installation, first recorded change is 0011. Original mixed log preserved.';

describe('Dashboard migration history', () => {
  it('accepts a full install or the explicitly audited hosted baseline', () => {
    expect(checkHistory(files, rows, null)).toEqual([]);
    expect(checkHistory(files, rows.slice(11), comment)).toEqual([]);
    expect(checkHistory(files, rows.slice(11, 12), comment)).toEqual(
      files.slice(12)
    );
  });

  it('halts on missing, reordered, changed or unexpected records', () => {
    const [first, second] = rows;
    const [initial] = files;
    if (!first || !second || !initial)
      throw new Error('Missing local migrations');
    for (const entries of [
      [],
      rows.slice(11),
      rows.slice(1),
      [...rows, first],
      [second, first],
      [{ ...first, hash: 'different' }],
    ]) {
      expect(() => checkHistory(files, entries, null)).toThrow();
    }
    expect(() => checkHistory(files, rows.slice(11), 'RECOVERY')).toThrow();
    expect(() =>
      checkHistory(
        [{ ...initial, hash: 'changed' }, ...files.slice(1)],
        rows.slice(11),
        comment
      )
    ).toThrow();
  });
});
