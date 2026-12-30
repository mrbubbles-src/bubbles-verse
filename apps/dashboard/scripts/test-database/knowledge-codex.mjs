import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { connect, executable, start } from '../test-helpers/local-codex.mjs';
import { issueFor } from './knowledge-api.mjs';
import { connection } from './knowledge-credentials.mjs';
import { withLocalAgent } from './knowledge-http.mjs';
import { correction, example } from './knowledge-submissions.mjs';

export const testCodex = (context) =>
  withLocalAgent(context, async (origin) => {
    const { spaceId, owner } = context;
    const { credentialId, token } = await issueFor(context, 'mcp');
    const toggle = (enabled) =>
      connection(owner, {
        action: 'set_release',
        credentialId,
        spaceId,
        enabled,
      });
    const cwd = await mkdtemp(join(tmpdir(), 'vault-client-'));
    let client;
    try {
      await mkdir(join(cwd, 'skills'));
      await cp(
        new URL('../../../../.agents/skills/coding-vault/', import.meta.url),
        join(cwd, 'skills/coding-vault'),
        { recursive: true }
      );
      await writeFile(
        join(cwd, 'config.toml'),
        [
          '[mcp_servers.coding_vault]',
          'url = "' + origin + '/api/mcp"',
          'bearer_token_env_var = "CODING_VAULT_TOKEN"',
        ].join('\n')
      );
      client = start(executable('codex'), ['app-server', '--stdio'], cwd, {
        CODING_VAULT_TOKEN: token,
      });
      const call = await connect(client, cwd, 'coding_vault', [
        'get_article',
        'get_article_section',
        'search_vault',
        'submit_article',
        'submit_update',
      ]);
      const input = { ...example(spaceId), title: 'Loopback check' };
      const { target } = input;
      const spaces = await call('search_vault', { mode: 'spaces' });
      assert.deepEqual(
        spaces.results.map((space) => space.spaceId),
        [spaceId]
      );
      await toggle(true);
      const first = await call('submit_article', input);
      assert.equal(first.status, 'released_internal');
      assert.deepEqual(await call('submit_article', input), first);
      const hit = await call('search_vault', { target, query: input.title });
      assert.equal(hit.results[0].itemId, first.itemId);
      const article = {
        target,
        itemId: first.itemId,
        revisionId: first.revisionId,
      };
      const outline = await call('get_article', {
        ...article,
        outlineOnly: true,
      });
      assert.equal(outline.markdown, undefined);
      const section = await call('get_article_section', {
        ...article,
        sectionId: outline.sections[1].id,
      });
      assert.equal(section.markdown, '## Change\n\nLimit rows.');
      const next = await call('submit_update', correction(target, first));
      assert.equal(next.status, 'released_internal');
      await toggle(false);
      assert.equal(
        (await call('submit_article', example(spaceId))).status,
        'pending_review'
      );
      assert.equal(
        (await call('submit_update', correction(target, next))).status,
        'pending_review'
      );
      const current = await call('get_article', {
        target,
        itemId: first.itemId,
      });
      assert.equal(current.revisionId, next.revisionId);
      console.log(
        'Verified the real Codex client, skill and five tools against disposable PostgreSQL.'
      );
    } finally {
      client?.stop();
      await Promise.allSettled([client?.exit]);
      await rm(cwd, { force: true, recursive: true });
    }
  });
