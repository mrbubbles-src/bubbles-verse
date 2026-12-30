import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { connection } from './knowledge-credentials.mjs';
import {
  execute,
  publicConnection,
  publicTarget,
  seedPublicExample,
} from './knowledge-public.mjs';
import { inbox } from './knowledge-review.mjs';
import {
  correction,
  example,
  status,
  submit,
} from './knowledge-submissions.mjs';

export async function testReferences(context) {
  const { db, area, spaceId, other, owner, member, outsider } = context;
  const draft = example(spaceId);
  const original = await submit(owner, draft);
  assert.equal(original.status, 'released_internal');
  const { itemId, revisionId } = original;
  const both = await publicConnection(
    context,
    ['read'],
    [{ spaceId, actions: ['read'] }]
  );
  const publicOnly = await publicConnection(context, ['read']);
  const target = draft.target;
  const location = { spaceId, itemId };
  const command = (action, args = {}) => ({ ...location, action, ...args });
  const ownerCommand = (action, args) => inbox(owner, command(action, args));
  const read = (session) =>
    execute(session, 'get_article', {
      target,
      itemId,
      includeReferences: true,
      outlineOnly: true,
    });
  const live = () =>
    execute(publicOnly, 'get_article', {
      target: publicTarget,
      itemId: 'published',
    });
  const before = await live();
  const missing = status('not_found');
  const conflict = status('conflict');
  const slug = 'published/published-guide/example';
  const preview = command('preview_reference', { slug });
  assert.deepEqual((await read(both)).references, []);
  for (const session of [member, outsider])
    await assert.rejects(inbox(session, preview), missing);
  await assert.rejects(
    inbox(owner, { ...preview, spaceId: other.spaceId }),
    missing
  );
  for (const hidden of ['hidden/hidden-guide/example', 'missing']) {
    await assert.rejects(inbox(owner, { ...preview, slug: hidden }), missing);
  }
  const link = async () => {
    const { publicItemId, publicRevisionId, currentRevisionId } = await inbox(
      owner,
      preview
    );
    return command('link_public', {
      publicItemId,
      publicRevisionId,
      currentRevisionId,
    });
  };
  const association = await link();
  assert.equal(association.currentRevisionId, revisionId);
  assert.equal(association.publicRevisionId, before.revisionId);
  await assert.rejects(
    inbox(owner, { ...association, currentRevisionId: randomUUID() }),
    conflict
  );
  await assert.rejects(
    inbox(owner, { ...association, publicRevisionId: '0'.repeat(64) }),
    conflict
  );
  await assert.rejects(inbox(member, association), missing);
  const [first, retry] = await Promise.all([
    inbox(owner, association),
    inbox(owner, association),
  ]);
  assert.deepEqual(first, retry);
  assert.ok(first.referenceId);
  const visible = {
    itemId: 'published',
    title: before.title,
    slug,
    articleType: 'knowledge_article',
    revisionId: before.revisionId,
  };
  for (const session of [both, member, owner])
    assert.deepEqual((await read(session)).references, [visible]);
  assert.equal(
    (await execute(both, 'get_article', { target, itemId })).references,
    undefined
  );
  await assert.rejects(read(publicOnly), missing);
  await assert.rejects(read(outsider), missing);
  assert.deepEqual(await live(), before);
  await assert.rejects(
    execute(both, 'get_article', {
      target: publicTarget,
      itemId: 'published',
      includeReferences: true,
    }),
    status('invalid')
  );
  const search = await execute(both, 'search_vault', {
    target,
    query: draft.title,
    limit: 20,
  });
  assert.ok(!JSON.stringify(search).includes(slug));
  const detach = command('unlink_public', first);
  await assert.rejects(inbox(member, detach), missing);
  await assert.rejects(
    inbox(owner, { ...detach, spaceId: other.spaceId }),
    missing
  );
  await connection(owner, {
    action: 'restrict',
    credentialId: both.credential.id,
    target: publicTarget,
    remove: 'read',
  });
  assert.deepEqual((await read(both)).references, []);
  assert.deepEqual((await read(member)).references, [visible]);
  const list = async () => (await ownerCommand('list_references')).references;
  assert.equal((await list())[0].article.slug, slug);

  // Deleting an independent public article must not fail or disclose a private relation.
  await seedPublicExample(context, 'temporary', 'Disposable', true);
  const extra = await ownerCommand('preview_reference', {
    slug: 'temporary/temporary-guide/example',
  });
  const disposable = await ownerCommand('link_public', {
    currentRevisionId: extra.currentRevisionId,
    publicItemId: extra.publicItemId,
    publicRevisionId: extra.publicRevisionId,
  });
  assert.equal((await read(member)).references.length, 2);
  await db`delete from ${db(area)}.content_items where id='temporary'`;
  assert.deepEqual((await read(member)).references, [visible]);
  assert.equal(
    (await list()).find((row) => row.referenceId === disposable.referenceId)
      .article,
    null
  );
  await ownerCommand('unlink_public', disposable);
  await db`delete from ${db(area)}.vault_categories where id='temporary-guide'`;
  await db`delete from ${db(area)}.vault_categories where id='temporary'`;

  await db`insert into ${db(area)}.content_item_tags("contentItemId",tag) values('published','AnotherTag')`;
  assert.deepEqual((await read(member)).references, []);
  assert.equal((await list())[0].article, null);
  await assert.rejects(inbox(owner, association), conflict);
  await inbox(owner, detach);
  await assert.rejects(inbox(owner, detach), missing);
  await db`delete from ${db(area)}.content_item_tags where "contentItemId"='published' and tag='AnotherTag'`;
  assert.deepEqual(await live(), before);
  assert.deepEqual((await read(member)).references, []);
  const second = await inbox(owner, await link());
  const changed = await submit(owner, correction(target, original));
  assert.equal(changed.status, 'released_internal');
  assert.equal((await list())[0].article, null);
  assert.deepEqual((await read(member)).references, []);
  await assert.rejects(inbox(owner, association), conflict);
  await ownerCommand('unlink_public', second);
  const final = await inbox(owner, await link());
  await ownerCommand('withdraw', {
    currentRevisionId: changed.revisionId,
    reason: 'Synthetic withdrawal.',
  });
  await assert.rejects(read(member), missing);
  assert.equal((await list())[0].article, null);
  await ownerCommand('unlink_public', final);
  const history =
    await db`select id from ${db(area)}.knowledge_references where "itemId"=${itemId} and "removedAt" is not null`;
  assert.equal(history.length, 4);
  await assert.rejects(
    db`delete from ${db(area)}.knowledge_references where id=${final.referenceId}`,
    (error) => error.code === '23514'
  );
  for (const session of [both, publicOnly])
    await connection(owner, {
      action: 'revoke',
      credentialId: session.credential.id,
    });
  console.log(
    'Verified private references, public invariance, both permissions and version changes in',
    owner.stage
  );
}
