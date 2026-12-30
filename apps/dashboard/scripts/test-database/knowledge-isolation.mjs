import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

import { withCaller } from '../../lib/vault/knowledge/database';
import {
  searchInput,
  searchKnowledge,
} from '../../lib/vault/knowledge/retrieval';
import { connection } from './knowledge-credentials.mjs';
import {
  example,
  makeConnection,
  status,
  submit,
} from './knowledge-submissions.mjs';

const list = (session) =>
  searchKnowledge(session, searchInput.parse({ mode: 'spaces' }));

/** Mutate only the two login fixtures on this disposable cluster. */
export async function testLoginIsolation(context, scope) {
  const { db, member, agentClient, area } = context;
  const { agent, credentialId } = await makeConnection(context, ['read']);
  const prefix = 'bv_vault_' + scope + '_knowledge_';
  const user = 'fixture_knowledge_' + scope;
  const agentLogin = user + '_agent';
  const unavailable = status('unavailable');
  const failClosed = async (breakLogin, repair, read) => {
    await db.unsafe(breakLogin);
    try {
      await assert.rejects(read(), unavailable);
    } finally {
      await db.unsafe(repair);
    }
  };
  await failClosed(
    'alter role ' + user + ' inherit',
    'alter role ' + user + ' noinherit',
    () => list(member)
  );
  await failClosed(
    'revoke ' + prefix + 'manager from ' + user,
    'grant ' + prefix + 'manager to ' + user + ' with inherit false, set true',
    () => list(member)
  );
  await failClosed(
    'grant ' +
      prefix +
      'reader to ' +
      agentLogin +
      ' with inherit false, set true',
    'revoke ' + prefix + 'reader from ' + agentLogin,
    () => list(agent)
  );
  await failClosed(
    'grant usage on schema ' + area + ' to ' + agentLogin,
    'revoke usage on schema ' + area + ' from ' + agentLogin,
    () => list(agent)
  );
  const foreign = scope === 'dev' ? 'coding_vault_prod' : 'coding_vault_dev';
  await failClosed(
    'grant usage on schema ' + foreign + ' to ' + prefix + 'reader',
    'revoke usage on schema ' + foreign + ' from ' + prefix + 'reader',
    () => list(member)
  );
  await failClosed(
    'grant create on schema ' + area + ' to ' + prefix + 'agent',
    'revoke create on schema ' + area + ' from ' + prefix + 'agent',
    () => list(agent)
  );
  for (const [principal, session] of [
    [agentLogin, agent],
    [prefix + 'agent', agent],
    [prefix + 'contributor', member],
    [user, member],
  ]) {
    await failClosed(
      'grant select (digest) on ' +
        area +
        '.knowledge_credentials to ' +
        principal,
      'revoke select (digest) on ' +
        area +
        '.knowledge_credentials from ' +
        principal,
      () => list(session)
    );
  }
  await failClosed(
    'grant ' +
      prefix +
      'contributor to ' +
      prefix +
      'agent with inherit false, set true',
    'revoke ' + prefix + 'contributor from ' + prefix + 'agent',
    () => list(agent)
  );
  assert.equal((await list(agent)).results.length, 1);
  const id = randomUUID();
  const digest = randomBytes(32).toString('hex');
  await db`insert into ${db(area)}.knowledge_credentials(id,"authUserId","githubProviderId",
    label,audience,digest,"createdAt","expiresAt")
    select ${id},"authUserId","githubProviderId",'Expired','api',${digest},
    now()-interval '2 days',now()-interval '1 day' from ${db(area)}.knowledge_credentials where id=${credentialId}`;
  const expired = { ...agent, credential: { id, digest, audience: 'api' } };
  await assert.rejects(list(expired), status('unauthorized'));

  await assert.rejects(
    withCaller(agent, async () => {
      throw new Error('test failed operation');
    }),
    /test failed operation/
  );
  const [clean] = await agentClient`select current_user=session_user as login,
    nullif(current_setting('bubbles.knowledge_proof',true),'') is null as proof,
    nullif(current_setting('bubbles.knowledge_authenticated',true),'') is null as authenticated,
    nullif(current_setting('bubbles.knowledge_credential',true),'') is null as credential`;
  assert.deepEqual(clean, {
    login: true,
    proof: true,
    authenticated: true,
    credential: true,
  });
  await connection(member, { action: 'revoke', credentialId });
  console.log(
    'Verified exact login roles, expired keys and connection cleanup in',
    member.stage
  );
}

export async function testReinvite(context, grant) {
  const { spaceId, membershipId, member, manage } = context;
  const { agent, toggle } = await makeConnection(context);
  await toggle(true);
  const input = example(spaceId);
  assert.equal((await submit(agent, input)).status, 'released_internal');
  await manage({ action: 'revoke_member', spaceId, membershipId });
  assert.deepEqual((await list(agent)).results, []);
  const fresh = await manage({ ...grant, spaceId });
  assert.notEqual(fresh.membershipId, membershipId);
  assert((await list(member)).results.some((row) => row.spaceId === spaceId));
  assert.deepEqual((await list(agent)).results, []);
  await assert.rejects(submit(agent, input), status('not_found'));
  await assert.rejects(submit(agent, example(spaceId)), status('not_found'));
  await assert.rejects(toggle(true), status('not_found'));
  await manage({
    action: 'revoke_member',
    spaceId,
    membershipId: fresh.membershipId,
  });
  console.log(
    'Verified old grants and retry receipts stay inaccessible after a new invitation in',
    member.stage
  );
}
