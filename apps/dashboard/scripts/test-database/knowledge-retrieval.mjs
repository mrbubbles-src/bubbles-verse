import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import {
  articleInput,
  readKnowledge,
  searchInput,
  searchKnowledge,
  sectionInput,
} from '../../lib/vault/knowledge/retrieval';
import { inbox } from './knowledge-review.mjs';
import {
  correction,
  example,
  makeConnection,
  status,
  submit,
} from './knowledge-submissions.mjs';

export const search = (session, input) =>
  searchKnowledge(session, searchInput.parse(input));
export const read = (session, input) =>
  readKnowledge(
    session,
    ('sectionId' in input ? sectionInput : articleInput).parse(input)
  );

export async function testRetrieval(context) {
  const { spaceId, other, owner, member, manage, membershipId } = context;
  const { agent, toggle } = await makeConnection(context);
  const target = { kind: 'internal', spaceId };
  const query = { target, query: 'route_handler', limit: 1 };
  const project = {
    action: 'create_category',
    spaceId,
    name: 'Collection',
    parentId: null,
    sortOrder: 1,
  };
  const root = await manage(project);
  const app = await manage({
    ...project,
    parentId: root.categoryId,
    name: 'Example',
  });
  const categories = { target, mode: 'targets', categoryId: root.categoryId };
  const browse = { target, mode: 'categories' };
  const visible = async (extra = {}) =>
    (await search(agent, { ...browse, ...extra })).results;
  const spaces = await search(agent, { mode: 'spaces' });
  assert.equal(spaces.results.length, 1);
  assert.equal(spaces.results[0].spaceId, spaceId);
  assert(!JSON.stringify(spaces).includes(membershipId));
  assert.equal(
    (await search(agent, categories)).results[0].categoryId,
    app.categoryId
  );
  assert.deepEqual(
    (await search(agent, { target, categoryId: root.categoryId })).results,
    []
  );
  const input = {
    ...example(spaceId),
    categoryId: app.categoryId,
    markdown:
      '## Handler\n\nUse `route_handler`.\n\n## Check\n\nTest the route.',
  };
  const pending = await submit(agent, input);
  assert.deepEqual(await visible(), []);
  await assert.rejects(
    search(agent, { ...browse, target: { ...target, spaceId: other.spaceId } }),
    status('not_found')
  );
  const foreign = await submit(owner, {
    ...example(other.spaceId),
    title: 'route_handler',
  });
  assert.deepEqual((await search(agent, query)).results, []);
  for (const itemId of [pending.itemId, foreign.itemId, randomUUID()]) {
    await assert.rejects(read(agent, { target, itemId }), status('not_found'));
  }
  await assert.rejects(
    search(agent, { ...query, target: { ...target, spaceId: other.spaceId } }),
    status('not_found')
  );
  await toggle(true);
  const first = await submit(agent, { ...input, requestId: randomUUID() });
  const second = await submit(agent, {
    ...input,
    requestId: randomUUID(),
    title: 'route_handler',
  });
  const results = await search(agent, query);
  const firstCategory = await search(agent, { ...browse, limit: 1 });
  assert.equal(firstCategory.results[0].categoryId, root.categoryId);
  assert.ok(firstCategory.nextCursor);
  const children = await visible({
    limit: 1,
    cursor: firstCategory.nextCursor,
  });
  assert.deepEqual(children, await visible({ categoryId: root.categoryId }));
  assert.deepEqual(children, await visible({ query: 'xamp' }));
  assert.deepEqual(children, [
    {
      categoryId: app.categoryId,
      name: 'Example',
      parentId: root.categoryId,
      parentName: 'Collection',
    },
  ]);
  await assert.rejects(
    search(agent, {
      ...browse,
      mode: 'targets',
      limit: 1,
      cursor: firstCategory.nextCursor,
    }),
    status('conflict')
  );
  assert.equal(results.results[0].itemId, second.itemId);
  assert(!JSON.stringify(results).includes('editorContent'));
  assert(!JSON.stringify(results).includes('bodyTerms'));
  assert(!JSON.stringify(results).includes('sources'));
  assert(!JSON.stringify(results).includes(foreign.itemId));
  assert(!JSON.stringify(results).includes(pending.itemId));
  const next = { ...query, cursor: results.nextCursor };
  const page = await search(agent, next);
  assert.equal(page.results[0].itemId, first.itemId);
  assert.equal(page.nextCursor, null);
  await assert.rejects(search(member, next), status('conflict'));
  await assert.rejects(
    search(agent, { ...next, query: 'handler' }),
    status('conflict')
  );
  assert.equal(
    (
      await search(agent, {
        target,
        tags: ['query'],
        categoryId: root.categoryId,
      })
    ).results.length,
    2
  );
  assert.equal(
    (await search(agent, { target, tags: ['unknown'] })).results.length,
    0
  );
  const article = {
    target,
    itemId: first.itemId,
    revisionId: first.revisionId,
  };
  const brief = await read(agent, { ...article, outlineOnly: true });
  assert.equal(brief.markdown, undefined);
  assert.equal(brief.sections.length, 2);
  const section = { ...article, sectionId: 's2' };
  assert.equal(
    (await read(agent, section)).markdown,
    '## Check\n\nTest the route.'
  );
  const full = await read(member, article);
  assert.equal(full.markdown, input.markdown);
  for (const key of [
    'editorContent',
    'bodyTerms',
    'sources',
    'credentialId',
    'createdByMembershipId',
  ])
    assert(!(key in full));
  await assert.rejects(
    read(agent, { ...section, sectionId: 's3' }),
    status('not_found')
  );
  const changed = await submit(agent, correction(target, first));
  const matchingIds = async (term) =>
    (await search(agent, { target, query: term })).results.map(
      (hit) => hit.itemId
    );
  assert.deepEqual(await matchingIds('route check'), [second.itemId]);
  assert.deepEqual(await matchingIds('stable paging'), [first.itemId]);
  assert.equal((await matchingIds('te_hand')).length, 2);
  await assert.rejects(read(agent, section), status('conflict'));
  await assert.rejects(read(agent, article), status('conflict'));
  await toggle(false);
  await assert.rejects(search(agent, next), status('conflict'));
  const waiting = await submit(agent, correction(target, changed));
  assert.equal(waiting.status, 'pending_review');
  assert.equal(
    (await read(agent, { target, itemId: first.itemId })).revisionId,
    changed.revisionId
  );
  await inbox(owner, {
    action: 'withdraw',
    itemId: first.itemId,
    currentRevisionId: changed.revisionId,
    reason: 'Archived.',
    spaceId,
  });
  await assert.rejects(read(agent, article), status('not_found'));
  assert.equal((await search(agent, query)).nextCursor, null);
  const modify = (expected, actions) =>
    manage({ action: 'set_grants', spaceId, membershipId, expected, actions });
  const original = ['read', 'suggest', 'release_internal'];
  await modify(original, ['suggest']);
  await assert.rejects(search(agent, browse), status('not_found'));
  await assert.rejects(search(agent, query), status('not_found'));
  await assert.rejects(
    read(agent, { target, itemId: second.itemId }),
    status('not_found')
  );
  assert.equal((await search(agent, categories)).results.length, 1);
  await modify(['suggest'], ['read']);
  await assert.rejects(search(agent, categories), status('not_found'));
  assert.deepEqual(await visible({ query: 'Example' }), children);
  await manage({
    ...project,
    action: 'edit_category',
    categoryId: app.categoryId,
    name: 'Later name',
    parentId: root.categoryId,
  });
  assert.deepEqual(await visible({ query: 'Example' }), []);
  assert.equal(
    (await visible({ query: 'Later' }))[0].categoryId,
    app.categoryId
  );
  await inbox(owner, {
    action: 'withdraw',
    itemId: second.itemId,
    currentRevisionId: second.revisionId,
    reason: 'Last visible article.',
    spaceId,
  });
  assert.deepEqual(await visible(), []);
  await modify(['read'], original);
  console.log(
    'Verified scoped ranking, category discovery, cursors and revision-bound sections in',
    owner.stage
  );
}
