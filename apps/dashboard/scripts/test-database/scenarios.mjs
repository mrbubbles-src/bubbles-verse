import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { withTestDatabase } from './cluster.mjs';

const folder = new URL('../../__tests__/drizzle/', import.meta.url);

test('Dashboard database contracts', async (t) => {
  await withTestDatabase(async (db) => {
    for (const file of readdirSync(folder)
      .filter((name) => name.endsWith('.sql'))
      .sort()) {
      await t.test(file, async () => {
        const sql = readFileSync(new URL(file, folder), 'utf8');
        const rollback = new Error('Scenario completed');
        await assert.rejects(
          db.begin(async (tx) => {
            await tx.unsafe(sql);
            throw rollback;
          }),
          (error) => error === rollback
        );
      });
    }
  });
});
