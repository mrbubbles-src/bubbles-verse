import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const command = fileURLToPath(
  new URL(
    '../../../the-coding-vault/scripts/check-reader-access.mjs',
    import.meta.url
  )
);

export async function testReaderLogin(db, port) {
  const secret = randomBytes(32).toString('hex');
  await db.unsafe(
    "create role fixture_access login noinherit password '" + secret + "'"
  );
  function verify(target, ok, reason) {
    const result = spawnSync(process.execPath, [command, target], {
      encoding: 'utf8',
      timeout: 15_000,
      env: {
        DATABASE_URL:
          'postgres://fixture_access:' +
          secret +
          '@127.0.0.1:' +
          port +
          '/postgres',
      },
    });
    const output = result.stdout + result.stderr;
    assert(!output.includes(secret) && !output.includes('fixture_access'));
    assert.equal(result.status, ok ? 0 : 1, output);
    assert.match(output, reason);
  }
  await db`grant bv_vault_prod_reader to fixture_access with inherit false, set true`;
  verify('prod', true, /verified/);
  verify('preview', false, /Specify dev or prod/);
  verify('dev', false, /expected reader/);
  await db`grant bv_vault_dev_reader to fixture_access with inherit false, set true`;
  verify('prod', false, /expected reader/);
  await db`revoke bv_vault_prod_reader from fixture_access`;
  verify('dev', true, /verified/);
  await db`grant bv_vault_dev_reader to fixture_access with inherit true`;
  verify('dev', false, /expected reader/);
  await db`grant bv_vault_dev_reader to fixture_access with inherit false`;
  await db`alter table coding_vault_dev.vault_entries disable row level security`;
  verify('dev', false, /inactive row security/);
  await db`alter table coding_vault_dev.vault_entries enable row level security`;
  await db`grant create on schema coding_vault_dev to bv_vault_dev_reader`;
  verify('dev', false, /schema access/);
  await db`revoke create on schema coding_vault_dev from bv_vault_dev_reader`;
  await db`create function coding_vault_dev.fixture_fn() returns int language sql as 'select 1'`;
  verify('dev', false, /function access/);
  await db`revoke all on function coding_vault_dev.fixture_fn() from public`;
  verify('dev', true, /verified/);
  await db`grant select ("editorContent") on coding_vault_dev.content_items to bv_vault_dev_reader`;
  verify('dev', false, /readable columns/);
  await db`revoke select ("editorContent") on coding_vault_dev.content_items from bv_vault_dev_reader`;
  await db`grant select on coding_vault_dev.vault_entries to fixture_access`;
  verify('dev', false, /Unexpected table/);
  await db`revoke select on coding_vault_dev.vault_entries from fixture_access`;
  await db`alter role fixture_access bypassrls`;
  verify('dev', false, /unprivileged/);
}
