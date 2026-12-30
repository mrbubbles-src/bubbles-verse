import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { withTestDatabase } from './cluster.mjs';
import { testKnowledgeSessions } from './knowledge-sessions.mjs';
import { testKnowledgeUpgrade } from './knowledge-upgrade.mjs';
import { testReaderLogin } from './reader-access.mjs';

const folder = new URL('../../__tests__/drizzle/', import.meta.url);

test(
  'Upgrade a populated pre-knowledge Dashboard and recover from a failed migration',
  testKnowledgeUpgrade
);

test('Dashboard database contracts', async (t) => {
  await withTestDatabase(async (db, port) => {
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
    await testKnowledgeSessions(t, db, port);
    await t.test('Vault reader login and effective grants', () =>
      testReaderLogin(db, port)
    );
  });
});
