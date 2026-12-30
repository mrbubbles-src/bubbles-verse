import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { appServer, executable, start } from '../test-helpers/local-codex.mjs';
import { turnFixture } from '../test-helpers/local-turn.mjs';
import { connection } from './knowledge-credentials.mjs';
import { withLocalAgent } from './knowledge-http.mjs';
import { correction, example } from './knowledge-submissions.mjs';

export async function testApproval(context) {
  const calls = [];
  const onMessage = ({ method, params }) => {
    if (method === 'tools/call')
      calls.push([params.name, params.arguments.requestId]);
  };
  await withLocalAgent(context, (origin) => exercise(context, origin, calls), {
    onMessage,
  });
}

async function exercise({ db, area, member, owner, spaceId }, origin, calls) {
  const { token, credentialId } = await connection(member, {
    action: 'issue',
    label: 'Local approval test',
    audience: 'mcp',
    assignments: [{ spaceId, actions: ['read', 'suggest'] }],
  });
  const enable = (enabled) =>
    connection(owner, {
      action: 'set_release',
      credentialId,
      spaceId,
      enabled,
    });
  const rows = async () =>
    Array.from(
      await db`
    select p."requestId",p."itemId",p."candidateRevisionId" as "revisionId",p.status,r."revisionId" as live
      from ${db(area)}.knowledge_proposals p left join ${db(area)}.knowledge_releases r
        on r."spaceId"=p."spaceId" and r."itemId"=p."itemId"
      where p."credentialId"=${credentialId} order by p."createdAt",p.id`
    );
  const home = await mkdtemp(join(tmpdir(), 'vault-confirm-'));
  let fixture, client;
  try {
    fixture = turnFixture(token);
    await writeFile(
      join(home, 'config.toml'),
      [
        ...fixture.config,
        '[mcp_servers.coding_vault]',
        'url = "' + origin + '/api/mcp"',
        'bearer_token_env_var = "CODING_VAULT_TOKEN"',
        'default_tools_approval_mode = "writes"',
      ].join('\n')
    );
    client = start(executable('codex'), ['app-server', '--stdio'], home, {
      CODING_VAULT_TOKEN: token,
    });
    const rpc = await appServer(client);
    const run = async (tool, args, choice, beforeDecision) => {
      const previous = calls.length;
      await fixture.turn(client, rpc, home, {
        tool,
        args,
        choice,
        async onPrompt() {
          assert.equal(
            calls.length,
            previous,
            'Sent tool input before confirmation'
          );
          await beforeDecision?.();
        },
      });
      const shouldSend = !choice || choice === 'accept';
      assert.deepEqual(
        calls.slice(previous),
        shouldSend ? [[tool, args.requestId]] : []
      );
    };
    await enable(true);
    await run('search_vault', { mode: 'spaces' });
    const input = example(spaceId);
    for (const choice of ['decline', 'cancel']) {
      await run('submit_article', input, choice);
      assert.deepEqual(await rows(), []);
    }
    await run('submit_article', input, 'accept');
    const before = await rows();
    assert.equal(before.length, 1);
    assert.equal(before[0].status, 'released_internal');
    assert.equal(before[0].live, before[0].revisionId);
    const update = correction(input.target, before[0]);
    await run('submit_update', update, 'cancel');
    assert.deepEqual(await rows(), before);
    // The owner withdraws direct release while the client's confirmation is still pending.
    await run('submit_update', update, 'accept', () => enable(false));
    const after = await rows();
    assert.equal(after.length, 2);
    const pending = after.find((row) => row.requestId === update.requestId);
    assert.equal(pending.status, 'pending_review');
    assert.equal(pending.live, before[0].revisionId);
    console.log(
      'Verified Codex write prompts, no MCP call on decline or cancellation, and live downgrade on acceptance'
    );
  } finally {
    if (client) {
      client.stop();
      await client.exit;
    }
    if (fixture) await fixture.stop();
    await rm(home, { recursive: true, force: true });
    await connection(member, { action: 'revoke', credentialId });
  }
}
