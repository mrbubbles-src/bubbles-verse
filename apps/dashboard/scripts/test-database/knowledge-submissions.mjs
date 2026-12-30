import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';

import {
  submission,
  submitKnowledge,
} from '../../lib/vault/knowledge/submissions';
import { agentFor, connection } from './knowledge-credentials.mjs';
import { removeDirectAccess, removeMemberGrants } from './knowledge-locks.mjs';

export const submit = (session, input) =>
  submitKnowledge(session, submission.parse(input));
export const status = (reason) => (error) => error.reason === reason;
export const example = (spaceId) => ({
  target: { kind: 'internal', spaceId },
  requestId: randomUUID(),
  title: 'Paging',
  description: 'Use a bounded query',
  reason: 'Verified a performance improvement',
  tags: ['query', 'paging'],
  sources: ['Synthetic test case'],
  categoryId: null,
  markdown: '## Problem\n\nWhole table.\n\n## Change\n\nLimit rows.',
  intent: 'internal_if_allowed',
});

export const correction = (target, { itemId, revisionId }) => ({
  target,
  requestId: randomUUID(),
  itemId,
  baseRevisionId: revisionId,
  sectionId: 's2',
  markdown: '## Change\n\nLimit rows in a stable order.',
  reason: 'Avoid duplicates.',
  intent: 'internal_if_allowed',
});

export async function makeConnection(
  { member, owner, spaceId, agentClient },
  actions = ['read', 'suggest']
) {
  const { token, credentialId } = await connection(member, {
    action: 'issue',
    label: 'Example client',
    audience: 'api',
    assignments: [{ spaceId, actions }],
  });
  const toggle = (enabled) =>
    connection(owner, {
      action: 'set_release',
      credentialId,
      spaceId,
      enabled,
    });
  return {
    agent: agentFor(owner.stage, agentClient, token),
    toggle,
    credentialId,
    token,
  };
}

export async function testSubmissions(context) {
  const {
    db,
    area,
    member,
    owner,
    outsider,
    spaceId,
    other,
    manage,
    agentUrl,
  } = context;
  const { agent, toggle, credentialId } = await makeConnection(context);
  const input = example(spaceId);
  const current = async (itemId) => {
    const [row] = await db`select v.* from ${db(area)}.knowledge_releases r
      join ${db(area)}.knowledge_revisions v on v.id=r."revisionId" where r."itemId"=${itemId}`;
    return row;
  };
  await assert.rejects(submit(outsider, input), status('not_found'));
  await assert.rejects(
    submit(agent, example(other.spaceId)),
    status('not_found')
  );
  await assert.rejects(
    submit(agent, { ...input, categoryId: randomUUID() }),
    status('not_found')
  );
  const pending = await submit(agent, input);
  assert.equal(pending.status, 'pending_review');
  assert.equal(await current(pending.itemId), undefined);
  await toggle(true);
  assert.deepEqual(await submit(agent, input), pending);
  await assert.rejects(
    submit(agent, { ...input, title: 'Changed' }),
    status('conflict')
  );

  const create = example(spaceId);
  const second = postgres(agentUrl, {
    max: 1,
    prepare: false,
    onnotice: () => {},
  });
  try {
    const [made, retried] = await Promise.all([
      submit(agent, create),
      submit({ ...agent, client: second }, create),
    ]);
    assert.deepEqual(made, retried);
    assert.equal(made.status, 'released_internal');
    const before = await current(made.itemId);
    assert.equal(before.id, made.revisionId);
    const change = correction(create.target, made);
    const next = await submit(agent, change);
    assert.equal(next.status, 'released_internal');
    assert.equal(next.itemId, made.itemId);
    assert.notEqual(next.revisionId, made.revisionId);
    assert.deepEqual(await submit(agent, change), next);
    const after = await current(made.itemId);
    assert.equal(after.baseRevisionId, made.revisionId);
    assert.deepEqual(
      after.editorContent.blocks.slice(0, 2),
      before.editorContent.blocks.slice(0, 2)
    );
    assert.deepEqual(after.sources, before.sources);
    await assert.rejects(
      submit(agent, { ...change, requestId: randomUUID() }),
      status('conflict')
    );
    const review = await submit(agent, {
      ...example(spaceId),
      intent: undefined,
    });
    assert.equal(review.status, 'pending_review');
    const queued = await removeDirectAccess(context, credentialId, () =>
      submit(agent, example(spaceId))
    );
    assert.equal(queued.status, 'pending_review');
    assert.equal(
      (await submit(agent, example(spaceId))).status,
      'pending_review'
    );
    const update = correction(create.target, next);
    const waiting = await submit(agent, update);
    assert.equal(waiting.status, 'pending_review');
    assert.equal((await current(made.itemId)).id, next.revisionId);
    await toggle(true);
    assert.deepEqual(await submit(agent, update), waiting);
    assert.deepEqual(await submit(agent, change), next);
    const [events] =
      await db`select count(*)::int as n from ${db(area)}.knowledge_events
      where "credentialId"=${credentialId} and event='released_internal'`;
    assert.equal(events.n, 2);
    const writeOnly = await makeConnection(context, ['suggest']);
    assert.equal(
      (await submit(writeOnly.agent, input)).status,
      'pending_review'
    );
    await assert.rejects(submit(writeOnly.agent, update), status('not_found'));
    const readOnly = await makeConnection(context, ['read']);
    await assert.rejects(submit(readOnly.agent, input), status('not_found'));
    await assert.rejects(readOnly.toggle(true), status('not_found'));
    await manage({ action: 'set_archived', spaceId, archived: true });
    await assert.rejects(submit(agent, create), status('not_found'));
    await manage({ action: 'set_archived', spaceId, archived: false });
    await assert.rejects(
      removeMemberGrants(context, () => submit(agent, example(spaceId))),
      status('not_found')
    );
    await assert.rejects(submit(agent, create), status('not_found'));
    await manage({
      action: 'set_grants',
      spaceId,
      membershipId: context.membershipId,
      expected: ['read', 'release_internal'],
      actions: ['read', 'suggest', 'release_internal'],
    });
    const human = await submit(member, input);
    assert.equal(human.status, 'released_internal');
    assert.notEqual(human.proposalId, pending.proposalId);
    await connection(owner, { action: 'revoke', credentialId });
    await assert.rejects(submit(agent, update), status('unauthorized'));
    console.log(
      'Verified concurrent retries, section changes and downgraded submissions in',
      owner.stage
    );
  } finally {
    await second.end();
  }
}
