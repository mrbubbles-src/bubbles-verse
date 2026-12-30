import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { connect, executable, start } from '../test-helpers/local-codex.mjs';

const server = 'coding_vault_pilot';
const url = 'http://127.0.0.1:39891/mcp';
test('local Codex discovers the skill and uses one scoped pilot connection', async () => {
  const bun = executable('bun');
  const codex = executable('codex');
  const cwd = await mkdtemp(join(tmpdir(), 'coding-vault-'));
  const token = randomBytes(32).toString('hex');
  const digest = createHash('sha256').update(token).digest('hex');
  const entry = fileURLToPath(new URL('./serve.mjs', import.meta.url));
  const pilot = start(bun, ['--no-env-file', entry, digest], cwd);
  let client;
  try {
    assert.match(await pilot.line(), /Synthetic Vault pilot/);
    assert.match(await pilot.line(), /review/);
    const denied = await fetch(url, { method: 'POST', redirect: 'error' });
    assert.equal(denied.status, 401);
    await mkdir(join(cwd, 'skills'));
    await cp(
      new URL('./skills/coding-vault/', import.meta.url),
      join(cwd, 'skills/coding-vault'),
      { recursive: true }
    );
    await writeFile(
      join(cwd, 'config.toml'),
      [
        '[mcp_servers.' + server + ']',
        'url = "' + url + '"',
        'bearer_token_env_var = "VAULT_PILOT_TOKEN"',
      ].join('\n')
    );
    client = start(codex, ['app-server', '--stdio'], cwd, {
      VAULT_PILOT_TOKEN: token,
    });
    const call = await connect(client, cwd, server, [
      'read_pilot_note',
      'submit_pilot_note',
    ]);
    const mode = async (value) => {
      pilot.send(value);
      assert.equal(await pilot.line(), 'Mode ' + value);
    };
    const read = (noteId, spaceId = 'sandbox') =>
      call('read_pilot_note', { spaceId, noteId });
    const submit = (baseRevisionId, requestId = randomUUID()) =>
      call('submit_pilot_note', {
        spaceId: 'sandbox',
        requestId,
        intent: 'internal_if_allowed',
        baseRevisionId,
        sample: baseRevisionId ? 'ordering' : 'paginate',
      });
    const welcome = await read('welcome');
    assert.equal(welcome.text, 'Synthetic Vault pilot');
    assert.equal((await read('welcome', 'blocked')).error, 'unavailable');
    await mode('release');
    const key = randomUUID();
    const note = await submit(undefined, key);
    assert.equal(note.status, 'released_internal');
    assert.deepEqual(await submit(undefined, key), note);
    const edit = await submit(note.revisionId);
    assert.equal(edit.status, 'released_internal');
    assert.equal(edit.noteId, note.noteId);
    await mode('review');
    assert.equal((await submit()).status, 'pending_review');
    assert.equal((await submit(edit.revisionId)).status, 'pending_review');
    const current = await read(note.noteId);
    assert.equal(current.connectionId, welcome.connectionId);
    assert.equal(current.revisionId, edit.revisionId);
    await mode('read');
    assert.equal((await submit()).error, 'unavailable');
    pilot.send('status');
    assert.equal(await pilot.line(), 'Submissions 4');
    pilot.send('revoke');
    assert.deepEqual(await pilot.exit, [0, null]);
  } finally {
    pilot.stop();
    client?.stop();
    await Promise.allSettled([pilot.exit, client?.exit]);
    await rm(cwd, { force: true, recursive: true });
  }
});
