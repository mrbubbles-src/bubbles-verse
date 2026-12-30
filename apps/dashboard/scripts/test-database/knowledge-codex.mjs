import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { connect, executable, start } from '../test-helpers/local-codex.mjs';
import { connection } from './knowledge-credentials.mjs';
import { withLocalAgent } from './knowledge-http.mjs';
import { insight } from './knowledge-public-proposals.mjs';
import { decide, preview } from './knowledge-public-review.mjs';
import { correction, example } from './knowledge-submissions.mjs';

export const testCodex = (context) =>
  withLocalAgent(context, async (origin) => {
    const { spaceId, owner } = context;
    const { credentialId, token } = await connection(owner, {
      action: 'issue',
      label: 'Loopback client',
      audience: 'mcp',
      assignments: [{ spaceId, actions: ['read', 'suggest'] }],
      publicActions: ['read', 'suggest'],
    });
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
      const categories = await call('search_vault', {
        target: { kind: 'public' },
        mode: 'categories',
      });
      assert.ok(
        categories.results.some((item) => item.categoryId === 'published-guide')
      );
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
      const general = { ...insight(), title: 'Choosing a page size' };
      const submitted = await call('submit_article', general);
      assert.equal(submitted.status, 'pending_review');
      assert.deepEqual(await call('submit_article', general), submitted);
      const pending = await decide(owner, preview(submitted.proposalId));
      assert.equal(pending.candidate.title, general.title);
      assert(!JSON.stringify(pending.candidate).includes(spaceId));
      const lookup = { target: general.target, query: general.title };
      assert.deepEqual((await call('search_vault', lookup)).results, []);
      const published = await call('get_article', {
        target: general.target,
        itemId: 'published',
      });
      const publicEdit = await call(
        'submit_update',
        correction(general.target, published)
      );
      assert.equal(publicEdit.status, 'pending_review');
      assert.deepEqual(
        await call('get_article', {
          target: general.target,
          itemId: 'published',
        }),
        published
      );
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
      const restrict = (remove) =>
        connection(owner, { action: 'restrict', credentialId, target, remove });
      await restrict('read');
      const onlySubmit = (await call('search_vault', { mode: 'spaces' }))
        .results[0];
      assert.equal(onlySubmit.spaceId, spaceId);
      assert.equal(onlySubmit.canRead, false);
      assert.equal(onlySubmit.canSuggest, true);
      assert.equal(onlySubmit.canRelease, false);
      assert.deepEqual(
        await call('get_article', { target, itemId: first.itemId }),
        { error: 'not_found' }
      );
      assert.deepEqual(await call('submit_update', correction(target, next)), {
        error: 'not_found',
      });
      const fresh = example(spaceId);
      assert.equal(
        (await call('submit_article', fresh)).status,
        'pending_review'
      );
      await restrict('suggest');
      assert.deepEqual(
        (await call('search_vault', { mode: 'spaces' })).results,
        []
      );
      assert.deepEqual(await call('submit_article', fresh), {
        error: 'not_found',
      });
      assert.deepEqual(
        await call('get_article', {
          target: general.target,
          itemId: 'published',
        }),
        published
      );
      console.log(
        'Verified Codex discovery, the skill, internal release, downgrade, scoped removal and separate public proposals.'
      );
    } finally {
      client?.stop();
      await Promise.allSettled([client?.exit]);
      await rm(cwd, { force: true, recursive: true });
    }
  });
