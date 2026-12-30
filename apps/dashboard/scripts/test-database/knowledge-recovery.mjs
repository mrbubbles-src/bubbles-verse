import assert from 'node:assert/strict';

import postgres from 'postgres';

import { runSpaceCommand } from '../../lib/vault/knowledge/spaces';
import { withTestDatabase } from './cluster.mjs';
import { knowledgeLoginChecks } from './knowledge-access.mjs';
import { knowledgeActors, withKnowledgeLogin } from './knowledge-accounts.mjs';
import { agentFor, connection } from './knowledge-credentials.mjs';
import { insight } from './knowledge-public-proposals.mjs';
import { decide, preview } from './knowledge-public-review.mjs';
import { execute } from './knowledge-public.mjs';
import { inbox } from './knowledge-review.mjs';
import { example, status, submit } from './knowledge-submissions.mjs';

const stage = 'development';

async function seed(owner, member, agentClient) {
  const { spaceId } = await runSpaceCommand(owner, {
    action: 'create_space',
    name: 'Recovery',
  });
  const { membershipId } = await runSpaceCommand(owner, {
    action: 'add_member',
    spaceId,
    userId: member.principal.userId,
    actions: ['read'],
  });
  const reader = () =>
    connection(member, {
      action: 'issue',
      label: 'Reader',
      audience: 'api',
      assignments: [{ spaceId, actions: ['read'] }],
    });
  const prior = await reader();
  const active = await reader();
  await connection(owner, {
    action: 'revoke',
    credentialId: prior.credentialId,
  });
  const editor = await connection(owner, {
    action: 'issue',
    label: 'Editor',
    audience: 'api',
    assignments: [],
    publicActions: ['read', 'suggest'],
  });
  const draft = { ...insight(), categoryId: null };
  const proposed = await execute(
    agentFor(stage, agentClient, editor.token),
    'submit_article',
    draft
  );
  const input = example(spaceId);
  const live = await submit(owner, input);
  assert.equal(live.status, 'released_internal');
  const pending = await submit(owner, {
    ...example(spaceId),
    title: 'Waiting',
    intent: 'review_only',
  });
  return {
    spaceId,
    membershipId,
    prior,
    active,
    editor,
    draft,
    proposed,
    input,
    live,
    pending,
  };
}

async function applyChanges(owner, { spaceId, membershipId, active, live }) {
  await connection(owner, {
    action: 'revoke',
    credentialId: active.credentialId,
  });
  await runSpaceCommand(owner, {
    action: 'revoke_member',
    spaceId,
    membershipId,
  });
  const result = await inbox(owner, {
    action: 'withdraw',
    spaceId,
    itemId: live.itemId,
    currentRevisionId: live.revisionId,
    reason: 'Retired',
  });
  assert.equal(result.status, 'withdrawn');
}

async function verify(owner, member, agentClient, records, changed) {
  const {
    spaceId,
    prior,
    active,
    editor,
    draft,
    proposed,
    input,
    live,
    pending,
  } = records;
  const agent = ({ token }) => agentFor(stage, agentClient, token);
  const read = (caller) =>
    execute(caller, 'get_article', {
      target: input.target,
      itemId: live.itemId,
    });
  await assert.rejects(read(agent(prior)), status('unauthorized'));
  if (changed) {
    await assert.rejects(read(agent(active)), status('unauthorized'));
    await assert.rejects(read(owner), status('not_found'));
    assert.deepEqual(await runSpaceCommand(member, { action: 'list' }), {
      spaces: [],
    });
  } else {
    const current = await read(agent(active));
    assert.equal(current.markdown, input.markdown);
    assert.equal(current.revisionId, live.revisionId);
    assert.deepEqual(await read(member), current);
  }
  const queue = await inbox(owner, { action: 'inbox', spaceId });
  assert.deepEqual(
    queue.proposals.map((p) => p.proposalId),
    [pending.proposalId]
  );
  const check = preview(proposed.proposalId);
  const candidate = await decide(owner, check);
  assert.equal(candidate.original.markdown, draft.markdown);
  assert.equal(candidate.candidateRevisionId, proposed.revisionId);
  await assert.rejects(decide(member, check), status('not_found'));
  assert.deepEqual(
    await execute(agent(editor), 'search_vault', {
      target: draft.target,
      query: draft.title,
    }),
    {
      results: [],
      nextCursor: null,
    }
  );
  assert.deepEqual(
    await execute(agent(editor), 'search_vault', { mode: 'spaces' }),
    {
      results: [],
      nextCursor: null,
    }
  );
}

function copyUrl(url, database) {
  const target = new URL(url);
  target.pathname = '/' + database;
  return target.href;
}

await withTestDatabase(async (db, port, _upgrade, backup) => {
  const actors = await knowledgeActors(db);
  await db`insert into coding_vault_dev.knowledge_owner ("authUserId","githubProviderId")
    values (${actors.owner.id},${actors.owner.provider})`;
  const session = (client, { id, session }) => ({
    stage,
    client,
    principal: { userId: id, sessionId: session },
  });
  await withKnowledgeLogin(db, port, 'dev', async (client, sessionUrl) => {
    const owner = session(client, actors.owner);
    const member = session(client, actors.member);
    await withKnowledgeLogin(
      db,
      port,
      'dev',
      async (agentClient, agentUrl) => {
        const records = await seed(owner, member, agentClient);
        await verify(owner, member, agentClient, records, false);
        const restore = backup();
        await applyChanges(owner, records);
        await verify(owner, member, agentClient, records, true);

        // The backup predates the revocations. Keep the copy isolated and replay known decisions.
        const database = await restore();
        const urls = {
          sessionUrl: copyUrl(sessionUrl, database),
          agentUrl: copyUrl(agentUrl, database),
        };
        const checks = knowledgeLoginChecks(urls, 'dev');
        checks.session();
        checks.agent();
        const options = { max: 1, prepare: false, onnotice: () => {} };
        const sessionCopy = postgres(urls.sessionUrl, options);
        const agentCopy = postgres(urls.agentUrl, options);
        try {
          const ownerCopy = session(sessionCopy, actors.owner);
          const memberCopy = session(sessionCopy, actors.member);
          await verify(ownerCopy, memberCopy, agentCopy, records, false);
          await applyChanges(ownerCopy, records);
          await verify(ownerCopy, memberCopy, agentCopy, records, true);
          await verify(owner, member, agentClient, records, true);
          console.log(
            'Verified restored grants and pending reviews. Reapplied revocation, member removal and withdrawal on the isolated copy.'
          );
        } finally {
          await Promise.all([sessionCopy.end(), agentCopy.end()]);
        }
      },
      true
    );
  });
});
