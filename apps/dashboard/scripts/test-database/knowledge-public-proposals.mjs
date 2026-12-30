import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { connection } from './knowledge-credentials.mjs';
import {
  execute,
  publicConnection,
  publicTarget,
} from './knowledge-public.mjs';
import { example, status } from './knowledge-submissions.mjs';

export const insight = () => ({
  target: publicTarget,
  requestId: randomUUID(),
  articleType: 'development_insight',
  categoryId: 'published-guide',
  title: 'Bounded results',
  description: 'Query a small window before sending a response.',
  tags: ['paging'],
  markdown:
    '## Problem\n\nAvoid moving every row.\n\n## Query\n\nLimit rows and order by ID.',
  reason: 'Transferable performance lesson.',
  intent: 'internal_if_allowed',
});

export async function testPublicProposals(context) {
  const { db, area, spaceId, owner } = context;
  const agent = await publicConnection(
    context,
    ['read', 'suggest'],
    [{ spaceId, actions: ['read', 'suggest'] }]
  );
  await connection(owner, {
    action: 'set_release',
    credentialId: agent.credential.id,
    spaceId,
    enabled: true,
  });
  const direct = await execute(agent, 'submit_article', {
    ...example(spaceId),
    title: 'Internal investigation',
    sources: ['Internal reference'],
  });
  assert.equal(direct.status, 'released_internal');
  const input = insight();
  const submit = (payload) => execute(agent, 'submit_article', payload);
  for (const field of [
    { spaceId },
    { sources: ['Internal reference'] },
    { slug: 'unsafe' },
    { status: 'published' },
    { itemId: direct.itemId },
    { target: { ...publicTarget, spaceId } },
  ])
    await assert.rejects(submit({ ...input, ...field }), status('invalid'));
  await assert.rejects(
    submit({ ...input, categoryId: 'hidden-guide' }),
    status('not_found')
  );
  const suggestion = await submit(input);
  assert.equal(suggestion.status, 'pending_review');
  assert.equal(suggestion.itemId, undefined);
  assert.deepEqual(await submit(input), suggestion);
  await assert.rejects(
    submit({ ...input, title: 'Different' }),
    status('conflict')
  );
  const [stored] =
    await db`select document from ${db(area)}.publication_versions where id=${suggestion.revisionId}`;
  for (const marker of [
    direct.itemId,
    direct.revisionId,
    spaceId,
    'Internal reference',
    'Internal investigation',
  ])
    assert(!JSON.stringify(stored).includes(marker));
  const live = { target: publicTarget, itemId: 'published' };
  const before = await execute(agent, 'get_article', live);
  const change = {
    ...live,
    requestId: randomUUID(),
    baseRevisionId: before.revisionId,
    sectionId: 's2',
    markdown: '## Verify\n\nCheck the output.',
    reason: 'Add verification.',
    intent: 'internal_if_allowed',
  };
  const proposedUpdate = await execute(agent, 'submit_update', change);
  assert.equal(proposedUpdate.status, 'pending_review');
  assert.deepEqual(await execute(agent, 'get_article', live), before);
  await assert.rejects(
    execute(agent, 'submit_update', {
      ...change,
      requestId: randomUUID(),
      baseRevisionId: 'a'.repeat(64),
    }),
    status('conflict')
  );
  const search = (query) =>
    execute(agent, 'search_vault', { target: publicTarget, query });
  assert.deepEqual((await search(input.title)).results, []);
  assert.deepEqual((await search('Internal investigation')).results, []);
  const restricted = await publicConnection(context, ['read']);
  await assert.rejects(
    execute(restricted, 'submit_article', input),
    status('not_found')
  );
  const [count] =
    await db`select count(*)::int as n from ${db(area)}.content_items`;
  assert.equal(count.n, 2);
  console.log(
    'Verified independent public proposals and no public effect before approval in',
    owner.stage
  );
  return { agent, input, suggestion, change, proposedUpdate, before };
}
