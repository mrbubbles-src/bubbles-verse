import assert from 'node:assert/strict';

import { connection } from './knowledge-credentials.mjs';
import { insight } from './knowledge-public-proposals.mjs';
import {
  execute,
  publicConnection,
  publicTarget,
} from './knowledge-public.mjs';
import {
  correction,
  example,
  makeConnection,
  status,
} from './knowledge-submissions.mjs';

export async function testRestrictions(context) {
  const { owner, member, spaceId, other } = context;
  const actions = ['read', 'suggest'];
  const agent = await publicConnection(context, actions, [
    { spaceId, actions },
    { spaceId: other.spaceId, actions },
  ]);
  const credentialId = agent.credential.id;
  const enable = (id) =>
    connection(owner, {
      action: 'set_release',
      credentialId,
      spaceId: id,
      enabled: true,
    });
  const remove = (target, permission) => ({
    action: 'restrict',
    credentialId,
    target,
    remove: permission,
  });
  const history = { action: 'history', credentialId };
  const draft = example(spaceId);
  const suggest = remove(draft.target, 'suggest');
  const submit = (body) => execute(agent, 'submit_article', body);
  const read = (target, itemId) =>
    execute(agent, 'get_article', { target, itemId });
  const missing = status('not_found');

  await enable(spaceId);
  await enable(other.spaceId);
  await assert.rejects(connection(member, suggest), missing);
  await assert.rejects(connection(member, history), missing);
  const first = await submit(draft);
  assert.equal(first.status, 'released_internal');
  await connection(owner, suggest);
  await assert.rejects(submit(draft), missing);
  await assert.rejects(submit(example(spaceId)), missing);
  await assert.rejects(connection(owner, suggest), missing);
  await assert.rejects(enable(spaceId), missing);
  await read(draft.target, first.itemId);

  const second = example(other.spaceId);
  const live = await submit(second);
  assert.equal(live.status, 'released_internal');
  await read(second.target, live.itemId);
  await connection(owner, remove(second.target, 'read'));
  await assert.rejects(read(second.target, live.itemId), missing);
  await assert.rejects(
    execute(agent, 'submit_update', correction(second.target, live)),
    missing
  );
  assert.equal(
    (await submit(example(other.spaceId))).status,
    'released_internal'
  );

  const query = { target: publicTarget, query: 'Visible' };
  await execute(agent, 'search_vault', query);
  await connection(owner, remove(publicTarget, 'read'));
  await assert.rejects(execute(agent, 'search_vault', query), missing);
  assert.equal((await submit(insight())).status, 'pending_review');
  await connection(owner, remove(publicTarget, 'suggest'));
  await assert.rejects(submit(insight()), missing);
  await read(draft.target, first.itemId);

  const { events } = await connection(owner, history);
  assert.equal(events.length, 8);
  assert.ok(events.every((e) => e.actorId === owner.principal.userId));
  assert.deepEqual(
    events
      .filter((e) => e.spaceId === spaceId)
      .map((e) => e.event)
      .sort(),
    ['release_disabled', 'release_enabled', 'suggest_removed']
  );
  assert.ok(
    events.some(
      (e) => e.event === 'read_removed' && e.spaceId === other.spaceId
    )
  );
  assert.ok(
    events.some((e) => e.event === 'read_removed' && e.spaceId === null)
  );
  assert.doesNotMatch(JSON.stringify(events), /digest|token|cv1\./i);
  assert.deepEqual(
    (await connection(owner, { ...history, offset: 2 })).events,
    events.slice(2)
  );
  await connection(owner, { action: 'revoke', credentialId });
  assert.equal((await connection(owner, history)).events[0].event, 'revoked');

  const personal = await makeConnection(context);
  const ownHistory = { ...history, credentialId: personal.credentialId };
  await assert.rejects(connection(member, ownHistory), missing);
  await connection(member, {
    ...remove(draft.target, 'read'),
    credentialId: personal.credentialId,
  });
  await connection(owner, { ...suggest, credentialId: personal.credentialId });
  const audit = (await connection(owner, ownHistory)).events;
  assert.equal(
    audit.find((e) => e.event === 'read_removed').actorId,
    member.principal.userId
  );
  assert.equal(
    audit.find((e) => e.event === 'suggest_removed').actorId,
    owner.principal.userId
  );
  await connection(member, {
    action: 'revoke',
    credentialId: personal.credentialId,
  });
  console.log(
    'Verified independent grant removal, actor attribution and credential history in',
    owner.stage
  );
}
