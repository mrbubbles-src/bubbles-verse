import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import {
  publicationCommand,
  reviewPublication,
} from '../../lib/vault/knowledge/publications/review';
import { insight } from './knowledge-public-proposals.mjs';
import { execute, publicTarget } from './knowledge-public.mjs';
import { status } from './knowledge-submissions.mjs';

export const decide = (session, input) =>
  reviewPublication(session, publicationCommand.parse(input));
export const preview = (proposalId) => ({ action: 'preview', proposalId });
export const approve = ({ proposalId, candidateRevisionId, reviewTag }) => ({
  action: 'publish',
  proposalId,
  candidateRevisionId,
  reviewTag,
  confirmPublication: true,
});

export function revision(input, suggestion) {
  const { articleType, categoryId, title, description, markdown, tags } = input;
  return {
    action: 'revise',
    proposalId: suggestion.proposalId,
    candidateRevisionId: suggestion.revisionId,
    articleType,
    categoryId,
    title,
    description,
    markdown,
    tags,
    slug: 'published/published-guide/bounded',
  };
}

export async function testPublicReview(context, records) {
  const { db, area, member, owner, outsider } = context;
  const { agent, input, suggestion, proposedUpdate, before } = records;
  const act = (args) => decide(owner, args);
  const review = preview(suggestion.proposalId);
  const pending = await act(review);
  const history = {
    action: 'history',
    proposalId: suggestion.proposalId,
    limit: 1,
  };
  const compare = {
    action: 'compare',
    proposalId: suggestion.proposalId,
    revisionId: suggestion.revisionId,
  };
  for (const command of [history, compare]) {
    await assert.rejects(decide(member, command), status('not_found'));
    await assert.rejects(decide(outsider, command), status('not_found'));
    await assert.rejects(
      act({ ...command, proposalId: randomUUID() }),
      status('not_found')
    );
    await assert.rejects(
      act({ ...command, revisionId: proposedUpdate.revisionId }),
      status('not_found')
    );
  }
  const originalVersion = await act(compare);
  assert.equal(originalVersion.previous, null);
  assert.equal(originalVersion.selected.markdown, input.markdown);
  assert.equal(originalVersion.selected.slug, null);
  for (const field of [
    'reviewTag',
    'editorContent',
    'serializedContent',
    'payloadHash',
    'credentialId',
  ])
    assert.ok(!JSON.stringify(originalVersion).includes(field));
  assert.equal(pending.reviewTag, null);
  assert.equal(pending.original.markdown, input.markdown);
  assert.equal((await act({ action: 'list' })).proposals.length, 2);
  assert.equal(pending.author.displayName, 'Fixture');
  await assert.rejects(decide(outsider, review), status('not_found'));
  await assert.rejects(decide(member, { action: 'list' }), status('not_found'));

  const apply = revision(input, suggestion);
  const first = await act(apply);
  const firstPage = await act(history);
  assert.equal(firstPage.status, 'pending_review');
  assert.equal(firstPage.decidedAt, null);
  assert.equal(firstPage.revisions.length, 1);
  assert.equal(firstPage.revisions[0].revisionId, first.candidateRevisionId);
  assert.equal(firstPage.nextRevisionId, suggestion.revisionId);
  assert.equal(firstPage.revisions[0].credentialId, null);
  assert.equal(firstPage.revisions[0].actorId, owner.principal.userId);
  assert.ok(!('markdown' in firstPage.revisions[0]));
  const ready = await act(review);
  assert.equal(ready.candidateRevisionId, first.candidateRevisionId);
  assert.equal(ready.candidate.slug, apply.slug);
  assert(ready.reviewTag);
  assert(
    !publicationCommand.safeParse({
      ...approve(ready),
      confirmPublication: false,
    }).success
  );
  assert(
    !publicationCommand.safeParse({ ...approve(ready), title: 'Different' })
      .success
  );
  await assert.rejects(decide(outsider, approve(ready)), status('not_found'));
  await assert.rejects(
    act({ ...approve(ready), candidateRevisionId: suggestion.revisionId }),
    status('conflict')
  );
  await assert.rejects(act(apply), status('conflict'));

  await db`update ${db(area)}.vault_categories set name='Changed after preview' where id='published-guide'`;
  await assert.rejects(act(approve(ready)), status('conflict'));
  const fresh = await act(review);
  await act({
    ...apply,
    candidateRevisionId: first.candidateRevisionId,
    title: 'Bounded query results',
  });
  await assert.rejects(act(approve(fresh)), status('conflict'));
  const current = await act(review);
  const continued = await act({
    ...history,
    revisionId: firstPage.nextRevisionId,
  });
  assert.equal(continued.revisions[0].revisionId, suggestion.revisionId);
  assert.equal(continued.revisions[0].credentialId, pending.credentialId);
  assert.equal(continued.revisions[0].actorId, owner.principal.userId);
  assert.equal(continued.nextRevisionId, null);
  const middle = await act({
    ...compare,
    revisionId: first.candidateRevisionId,
  });
  assert.deepEqual(middle.previous, originalVersion.selected);
  assert.equal(middle.selected.slug, apply.slug);
  const latest = await act({
    ...compare,
    revisionId: current.candidateRevisionId,
  });
  assert.deepEqual(latest.previous, middle.selected);
  assert.notEqual(latest.selected.title, latest.previous.title);
  const released = await act(approve(current));
  assert.equal(released.status, 'published');
  const archive = await act({ ...history, limit: 20 });
  assert.equal(archive.status, 'published');
  assert.equal(archive.publishedItemId, released.itemId);
  assert.equal(archive.decidedBy, owner.principal.userId);
  assert.ok(Date.parse(archive.decidedAt));
  assert.equal(archive.nextRevisionId, null);
  assert.deepEqual(
    archive.revisions.map((item) => item.revisionId),
    [
      current.candidateRevisionId,
      first.candidateRevisionId,
      suggestion.revisionId,
    ]
  );
  await assert.rejects(act(approve(current)), status('conflict'));
  const live = await execute(agent, 'get_article', {
    target: publicTarget,
    itemId: released.itemId,
  });
  assert.equal(live.markdown, input.markdown);
  assert.equal(live.title, 'Bounded query results');
  for (const marker of [
    pending.credentialId,
    owner.principal.userId,
    current.candidateRevisionId,
    suggestion.proposalId,
  ])
    assert.ok(!JSON.stringify(live).includes(marker));
  assert.equal(live.articleType, 'development_insight');
  const matches = await execute(agent, 'search_vault', {
    target: publicTarget,
    articleType: 'development_insight',
  });
  assert.equal(matches.results.length, 1);
  assert.equal(matches.results[0].itemId, released.itemId);
  assert.deepEqual(await execute(agent, 'submit_article', input), suggestion);

  // The pending update used the former category name in its base version.
  const outdated = await act(preview(proposedUpdate.proposalId));
  assert.equal(outdated.reviewTag, null);
  await assert.rejects(
    act({ ...approve(outdated), reviewTag: current.reviewTag }),
    status('conflict')
  );
  const rejected = await act({
    action: 'reject',
    proposalId: proposedUpdate.proposalId,
    candidateRevisionId: proposedUpdate.revisionId,
    note: 'Please check the new category.',
  });
  assert.equal(rejected.status, 'rejected');
  const rejection = await act({
    ...history,
    proposalId: proposedUpdate.proposalId,
  });
  assert.equal(rejection.status, 'rejected');
  assert.equal(rejection.decisionNote, 'Please check the new category.');
  assert.equal(rejection.decidedBy, owner.principal.userId);
  assert.equal(rejection.publishedItemId, null);
  const original = { target: publicTarget, itemId: before.itemId };
  const source = await execute(agent, 'get_article', original);
  assert.equal(source.markdown, before.markdown);
  const update = await execute(agent, 'submit_update', {
    ...records.change,
    baseRevisionId: source.revisionId,
    requestId: randomUUID(),
  });
  const edited = await act(preview(update.proposalId));
  const result = await act(approve(edited));
  assert.equal(result.itemId, before.itemId);
  const changed = await execute(agent, 'get_article', original);
  assert.equal(changed.slug, before.slug);
  assert(changed.markdown.endsWith('Check the output.'));
  assert(!JSON.stringify(changed).includes('OnlyInEditor'));
  const [record] =
    await db`select "editorContent" from ${db(area)}.content_items where id=${before.itemId}`;
  assert.equal(record.editorContent.hidden, 'OnlyInEditor');
  assert.equal((await act({ action: 'list' })).proposals.length, 0);

  const other = insight();
  const conflict = await execute(agent, 'submit_article', other);
  await act({ ...revision(other, conflict), slug: 'wrong-path' });
  const invalid = await act(preview(conflict.proposalId));
  await assert.rejects(act(approve(invalid)), status('invalid'));
  await act({
    ...revision(other, conflict),
    candidateRevisionId: invalid.candidateRevisionId,
  });
  const collision = await act(preview(conflict.proposalId));
  await assert.rejects(
    act(approve(collision)),
    (error) => error.cause?.code === '23505'
  );
  assert.equal(
    (await act(preview(conflict.proposalId))).status,
    'pending_review'
  );
  console.log(
    'Verified owner-only public approval, exact context, stale review and rollback in',
    owner.stage
  );
}
