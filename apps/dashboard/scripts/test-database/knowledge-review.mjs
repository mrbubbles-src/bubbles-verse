import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';

import { inboxCommand, runInboxCommand } from '../../lib/vault/knowledge/inbox';
import {
  correction,
  example,
  makeConnection,
  status,
  submit,
} from './knowledge-submissions.mjs';

export const inbox = (session, input) =>
  runInboxCommand(session, inboxCommand.parse(input));
const decide = (spaceId, { proposalId, revisionId }, action = 'accept') => ({
  spaceId,
  proposalId,
  candidateRevisionId: revisionId,
  action,
});
const revise = (spaceId, receipt) => ({
  ...decide(spaceId, receipt, 'revise'),
  title: 'Bounded query',
  description: 'Revised note',
  markdown: '## Problem\n\nFull table.\n\n## Change\n\nLimit rows.',
  categoryId: null,
  note: 'Updated example.',
});

export async function testReview(context) {
  const { owner, member, outsider, spaceId, sessionUrl } = context;
  const { agent, credentialId, toggle } = await makeConnection(context);
  const review = (input) => inbox(owner, input);
  const input = example(spaceId);
  const draft = await submit(agent, input);
  const proposal = {
    action: 'proposal',
    proposalId: draft.proposalId,
    spaceId,
  };
  assert(
    (await review({ action: 'inbox', spaceId })).proposals.some(
      (row) => row.proposalId === draft.proposalId
    )
  );
  await assert.rejects(
    inbox(member, { action: 'inbox', spaceId }),
    status('not_found')
  );
  assert(
    (await inbox(member, { action: 'mine', spaceId })).proposals.some(
      (row) => row.proposalId === draft.proposalId
    )
  );
  await assert.rejects(inbox(outsider, proposal), status('not_found'));
  await assert.rejects(
    inbox(member, decide(spaceId, draft)),
    status('not_found')
  );
  await assert.rejects(
    inbox(member, revise(spaceId, draft)),
    status('not_found')
  );
  await review({
    ...decide(spaceId, draft, 'request_changes'),
    note: 'Please clarify the example.',
  });
  await assert.rejects(review(decide(spaceId, draft)), status('conflict'));
  const answered = await inbox(member, revise(spaceId, draft));
  assert.equal(answered.status, 'pending_review');
  const revision = await review({
    ...revise(spaceId, answered),
    description: 'Updated by reviewer.',
  });
  const details = await review(proposal);
  assert.equal(details.candidate.description, 'Updated by reviewer.');
  assert.equal(details.original.markdown, input.markdown);
  assert.equal(details.feedback.length, 3);
  assert.notEqual(details.candidate.revisionId, draft.revisionId);
  assert.equal(details.currentRevisionId, null);
  await assert.rejects(review(decide(spaceId, answered)), status('conflict'));
  const accepted = await review(decide(spaceId, revision));
  assert.equal(accepted.status, 'accepted');
  assert.equal((await review(proposal)).currentRevisionId, revision.revisionId);
  assert.deepEqual(await submit(agent, input), draft);
  await assert.rejects(review(decide(spaceId, revision)), status('conflict'));

  const update = correction(input.target, accepted);
  const first = await submit(agent, update);
  const second = await submit(agent, {
    ...update,
    requestId: randomUUID(),
    markdown: '## Change\n\nOther.',
  });
  const pool = postgres(sessionUrl, {
    max: 1,
    prepare: false,
    onnotice: () => {},
  });
  try {
    const results = await Promise.allSettled([
      review(decide(spaceId, first)),
      inbox({ ...owner, client: pool }, decide(spaceId, second)),
    ]);
    assert.equal(results.filter((row) => row.status === 'fulfilled').length, 1);
    const failed = results.findIndex((row) => row.status === 'rejected');
    assert.equal(results[failed].reason.reason, 'conflict');
    const loser = failed === 0 ? first : second;
    const winner = failed === 0 ? second : first;
    const rejected = await review({
      ...decide(spaceId, loser, 'reject'),
      note: 'Stale change.',
    });
    assert.equal(rejected.status, 'rejected');
    const current = (await review(proposal)).currentRevisionId;
    assert.equal(current, winner.revisionId);
    await assert.rejects(
      review({
        action: 'restore',
        spaceId,
        itemId: draft.itemId,
        reason: 'Ineligible version.',
        currentRevisionId: current,
        restoreRevisionId: loser.revisionId,
      }),
      status('not_found')
    );
  } finally {
    await pool.end();
  }

  await toggle(true);
  const live = await submit(agent, example(spaceId));
  const changed = await submit(agent, correction(input.target, live));
  await toggle(false);
  const history = {
    action: 'history',
    spaceId,
    credentialId,
    directOnly: true,
    since: '2020-01-01T00:00:00Z',
  };
  const log = await review(history);
  assert.equal(log.events.length, 2);
  assert.deepEqual(
    (await review({ ...history, until: '2021-01-01T00:00:00Z' })).events,
    []
  );
  const eventId = log.events.find(
    (row) => row.revisionId === changed.revisionId
  ).eventId;
  const compare = { action: 'compare', spaceId, eventId };
  await assert.rejects(inbox(member, compare), status('not_found'));
  const pair = await review(compare);
  assert.equal(pair.base.revisionId, live.revisionId);
  assert.equal(pair.revision.revisionId, changed.revisionId);
  const restore = {
    action: 'restore',
    spaceId,
    itemId: live.itemId,
    reason: 'Use the previous version.',
    currentRevisionId: changed.revisionId,
    restoreRevisionId: live.revisionId,
  };
  const fixed = await review(restore);
  assert.notEqual(fixed.revisionId, live.revisionId);
  assert.equal((await review(compare)).currentRevisionId, fixed.revisionId);
  await assert.rejects(review(restore), status('conflict'));
  const remove = {
    action: 'withdraw',
    spaceId,
    itemId: live.itemId,
    currentRevisionId: fixed.revisionId,
    reason: 'Retired.',
  };
  await assert.rejects(inbox(member, remove), status('not_found'));
  assert.equal((await review(remove)).status, 'withdrawn');
  assert.equal((await review(compare)).currentRevisionId, null);
  await assert.rejects(review(remove), status('conflict'));
  assert.equal(
    (await review({ ...restore, currentRevisionId: null })).status,
    'restored'
  );
  console.log(
    'Verified exact reviews, concurrent approvals, filtered history, restoration and withdrawal in',
    owner.stage
  );
}
