import assert from 'node:assert/strict';

import { sql } from 'drizzle-orm';

import {
  credentialCommand,
  parseCredential,
  runCredentialCommand,
} from '../../lib/vault/knowledge/credentials';
import { withCaller } from '../../lib/vault/knowledge/database';

export const connection = (session, args) =>
  runCredentialCommand(session, credentialCommand.parse(args));
export const agentFor = (stage, client, token, audience = 'api') => ({
  stage,
  client,
  credential: parseCredential('Bearer ' + token, stage, audience),
});
const status = (reason) => (error) =>
  error.reason === reason || error.cause?.code === reason;
const scopes = (session) =>
  withCaller(session, async ({ tx, schema }) =>
    Array.from(
      await tx.execute(
        sql`select * from ${schema}.knowledge_scopes() order by target_id`
      )
    )
  );

export async function testCredentials({
  db,
  area,
  member,
  owner,
  outsider,
  spaceId,
  other,
  agentClient,
}) {
  const { stage } = owner;
  const issue = {
    action: 'issue',
    label: 'Tool',
    audience: 'api',
    assignments: [{ spaceId, actions: ['read', 'suggest'] }],
  };
  const list = { action: 'list' };
  const pub = { ...issue, assignments: [], publicActions: ['read', 'suggest'] };
  assert(!credentialCommand.safeParse({ ...pub, publicActions: [] }).success);
  assert(
    !credentialCommand.safeParse({ ...pub, publicActions: ['publish'] }).success
  );
  await assert.rejects(connection(member, pub), status('not_found'));
  await assert.rejects(connection(outsider, pub), status('not_found'));
  const publicOnly = await connection(owner, pub);
  const details = (await connection(owner, list)).credentials.find(
    (row) => row.id === publicOnly.credentialId
  );
  assert.deepEqual(details.publicActions, ['read', 'suggest']);
  assert.deepEqual(details.assignments, []);
  assert.deepEqual(
    await scopes(agentFor(stage, agentClient, publicOnly.token)),
    []
  );
  await connection(owner, {
    action: 'revoke',
    credentialId: publicOnly.credentialId,
  });
  for (const actions of [
    ['release_internal'],
    ['read', 'read'],
    ['review'],
    [],
  ])
    assert(
      !credentialCommand.safeParse({
        ...issue,
        assignments: [{ spaceId, actions }],
      }).success
    );
  assert(!credentialCommand.safeParse({ ...issue, days: 91 }).success);
  await assert.rejects(
    connection(member, {
      ...issue,
      assignments: [
        ...issue.assignments,
        { spaceId: other.spaceId, actions: ['read'] },
      ],
    }),
    status('42501')
  );
  assert.deepEqual(await connection(member, list), { credentials: [] });
  const first = await connection(member, issue);
  const { credentialId, token } = first;
  const agent = agentFor(stage, agentClient, token);
  assert.throws(
    () => agentFor(stage, agentClient, token, 'mcp'),
    status('unauthorized')
  );
  assert.throws(
    () =>
      agentFor(
        stage === 'production' ? 'development' : 'production',
        agentClient,
        token
      ),
    status('unauthorized')
  );
  await assert.rejects(
    scopes({
      ...agent,
      credential: { ...agent.credential, digest: '0'.repeat(64) },
    }),
    status('unauthorized')
  );
  await assert.rejects(
    scopes({ ...agent, credential: { ...agent.credential, audience: 'mcp' } }),
    status('unauthorized')
  );
  await assert.rejects(
    scopes({ ...agent, client: member.client }),
    status('unavailable')
  );
  await assert.rejects(
    scopes({ ...member, client: agentClient }),
    status('unavailable')
  );
  const check = async (actions) => {
    const rows = await scopes(agent);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].target_id, spaceId);
    assert.equal(rows[0].key_id, credentialId);
    assert.deepEqual(rows[0].rights, actions);
  };
  await check(['read', 'suggest']);
  const target = { ...list, userId: member.principal.userId };
  assert.deepEqual(await connection(outsider, target), { credentials: [] });
  const displayed = await connection(owner, target);
  assert.equal(displayed.credentials.length, 1);
  assert(displayed.credentials[0].lastUsedAt);
  assert.equal(displayed.credentials[0].digest, undefined);
  assert(!JSON.stringify(displayed).includes(token));
  const toggle = {
    action: 'set_release',
    credentialId,
    spaceId,
    enabled: true,
  };
  await assert.rejects(connection(member, toggle), status('not_found'));
  await assert.rejects(
    connection(owner, { ...toggle, spaceId: other.spaceId }),
    status('not_found')
  );
  await connection(owner, toggle);
  await check(['read', 'release_internal', 'suggest']);
  await connection(member, { ...toggle, enabled: false });
  await check(['read', 'suggest']);
  await db`update ${db(area)}.knowledge_credentials set "windowStart"=now(),"requestCount"=59 where id=${credentialId}`;
  await assert.rejects(
    withCaller(agent, async () => {
      throw new Error('Rejected operation');
    }),
    /Rejected operation/
  );
  await assert.rejects(scopes(agent), status('rate_limited'));
  await db`update ${db(area)}.knowledge_credentials set "windowStart"=now()-interval '2 minutes' where id=${credentialId}`;
  await check(['read', 'suggest']);
  const revoke = { action: 'revoke', credentialId };
  await assert.rejects(connection(outsider, revoke), status('not_found'));
  await connection(member, revoke);
  await assert.rejects(scopes(agent), status('unauthorized'));
  await assert.rejects(connection(owner, toggle), status('not_found'));
  const next = await connection(member, issue);
  const rotated = agentFor(stage, agentClient, next.token);
  assert.equal((await scopes(rotated)).length, 1);
  const account = member.principal.userId;
  const disable = async (
    value
  ) => db`update private.dashboard_github_allowlist set dashboard_access=${!value}
    where github_username=(select github_username from private.dashboard_github_bindings where auth_user_id=${account})`;
  await disable(true);
  await assert.rejects(scopes(rotated), status('unauthorized'));
  await disable(false);
  await assert.rejects(scopes(rotated), status('unauthorized'));
  assert(
    (await connection(member, list)).credentials.every(
      (entry) => entry.revokedAt
    )
  );
  console.log(
    'Verified audience, login separation, scope changes, budgets and permanent revocation in',
    stage
  );
}
