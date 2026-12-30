import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

import { oauthConfig } from '../../lib/vault/knowledge/oauth/config';
import { connection } from './knowledge-credentials.mjs';
import { withLocalAgent } from './knowledge-http.mjs';
import { insight } from './knowledge-public-proposals.mjs';
import { execute, publicTarget } from './knowledge-public.mjs';
import { correction, example, status } from './knowledge-submissions.mjs';

export const oauthSettings = (issuer = 'https://issuer.example.test') => ({
  issuer,
  keys: issuer + '/jwks',
  client: 'fixture-client',
  binding: randomBytes(32).toString('hex'),
});

export async function testConsent(context) {
  const { owner, member, spaceId, other, agentClient } = context;
  const { stage } = owner;
  const actions = ['read', 'suggest'];
  const issue = {
    action: 'issue',
    label: 'OAuth test',
    audience: 'mcp_oauth',
    assignments: [{ spaceId, actions }],
    publicActions: actions,
  };
  const missing = status('not_found');
  const denied = status('unauthorized');
  await withLocalAgent(context, async () => {
    await assert.rejects(connection(owner, issue), missing);
  });
  await withLocalAgent(
    context,
    async () => {
      const config = oauthConfig(stage);
      assert.ok(config);
      const issued = await connection(owner, issue);
      const { credentialId } = issued;
      assert.deepEqual(Object.keys(issued).sort(), [
        'credentialId',
        'expiresAt',
      ]);
      const listed = (
        await connection(owner, { action: 'list' })
      ).credentials.find((row) => row.id === credentialId);
      assert.equal(listed.audience, 'mcp_oauth');
      assert.equal(listed.digest, undefined);
      assert.equal(listed.token, undefined);
      const agent = (scopes, override = {}) => ({
        stage,
        client: agentClient,
        credential: {
          audience: 'mcp_oauth',
          id: credentialId,
          digest: config.proof(owner.principal.userId, credentialId),
          scopes,
          expires: Math.floor(Date.now() / 1000) + 300,
          ...override,
        },
      });
      const read = ['vault:read'];
      const write = ['vault:suggest'];
      const release = [...write, 'vault:release_internal'];
      const all = [
        ...read,
        ...release,
        'vault:public:read',
        'vault:public:suggest',
      ];
      const probe = (caller) =>
        execute(caller, 'search_vault', { mode: 'spaces' });
      for (const invalid of [
        agent([]),
        agent(['vault:release_internal']),
        agent(all, { expires: 1 }),
        agent(all, { audience: 'mcp' }),
        agent(all, {
          digest: config.proof(member.principal.userId, credentialId),
        }),
      ])
        await assert.rejects(probe(invalid), denied);
      assert.equal((await probe(agent(read))).results.length, 1);
      assert.deepEqual((await probe(agent(['vault:public:read']))).results, []);

      const draft = example(spaceId);
      const submit = (scopes, input = draft) =>
        execute(agent(scopes), 'submit_article', input);
      const searchPublic = (scopes) =>
        execute(agent(scopes), 'search_vault', {
          target: publicTarget,
          query: 'Visible',
        });
      await assert.rejects(submit(read), missing);
      await assert.rejects(submit(all, example(other.spaceId)), missing);
      await assert.rejects(submit(release, insight()), missing);
      await assert.rejects(searchPublic(read), missing);
      await assert.rejects(searchPublic(['vault:public:suggest']), missing);
      await searchPublic(['vault:public:read']);
      assert.equal(
        (await submit(['vault:public:suggest'], insight())).status,
        'pending_review'
      );
      assert.equal((await submit(all, insight())).status, 'pending_review');

      const toggle = (enabled) =>
        connection(owner, {
          action: 'set_release',
          credentialId,
          spaceId,
          enabled,
        });
      assert.equal(
        (await submit(all, example(spaceId))).status,
        'pending_review'
      );
      await toggle(true);
      assert.equal(
        (await submit(write, example(spaceId))).status,
        'pending_review'
      );
      const active = await submit(release);
      assert.equal(active.status, 'released_internal');
      await assert.rejects(submit(read), missing);
      const get = (scopes) =>
        execute(agent(scopes), 'get_article', {
          target: draft.target,
          itemId: active.itemId,
        });
      await get(read);
      await assert.rejects(get(release), missing);
      const edit = (scopes) =>
        execute(
          agent(scopes),
          'submit_update',
          correction(draft.target, active)
        );
      await assert.rejects(edit(release), missing);
      assert.equal((await edit([...read, ...write])).status, 'pending_review');
      assert.equal((await edit(all)).status, 'released_internal');
      await toggle(false);
      assert.equal(
        (await submit(all, example(spaceId))).status,
        'pending_review'
      );

      await connection(owner, {
        action: 'restrict',
        credentialId,
        target: draft.target,
        remove: 'suggest',
      });
      await assert.rejects(submit(all), missing);
      await get(all);
      await connection(owner, { action: 'revoke', credentialId });
      await assert.rejects(get(all), denied);
    },
    oauthSettings()
  );
  console.log(
    'Verified OAuth consent, live connection limits and revocation in',
    stage
  );
}
