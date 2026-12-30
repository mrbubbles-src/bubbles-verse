import assert from 'node:assert/strict';

import { serializeToMdx } from '@bubbles/markdown-editor/serialize-to-mdx';

import { operations } from '../../lib/vault/knowledge/agent/operations';
import { withCaller } from '../../lib/vault/knowledge/database';
import { importDocument } from '../../lib/vault/knowledge/markdown';
import { agentFor, connection } from './knowledge-credentials.mjs';
import { status } from './knowledge-submissions.mjs';

export const publicTarget = { kind: 'public' };
export const execute = (session, tool, args) =>
  withCaller(session, (ctx) => operations[tool].execute(ctx, args));

export async function publicConnection(
  { owner, agentClient },
  publicActions,
  assignments = []
) {
  const issued = await connection(owner, {
    action: 'issue',
    label: 'Public test',
    audience: 'api',
    publicActions,
    assignments,
  });
  return agentFor(owner.stage, agentClient, issued.token);
}

export async function seedPublicExample({ area, db }, item, label, live) {
  const section =
    '## Overview\n\n' +
    label +
    ' is a reusable example.\n\n## Verify\n\nMeasure a sample.';
  const { editorContent } = importDocument(section);
  const mdx = serializeToMdx(editorContent);
  const doc = { ...editorContent, hidden: 'OnlyInEditor' };
  await db`insert into ${db(area)}.vault_categories(id,name,slug) values(${item},${label},${item})`;
  await db`insert into ${db(area)}.vault_categories(id,name,slug,"parentId")
    values(${item + '-guide'},${label + ' Guide'},${item + '-guide'},${item})`;
  await db`insert into ${db(area)}.content_items(id,"appModuleId","contentType",title,slug,description,
    "serializedContent","editorContent","authorProfileId","createdByProfileId","updatedByProfileId")
    select ${item},id,'vault_entry',${label},${item + '/' + item + '-guide/example'},${label + ' Description'},
      ${mdx},${JSON.stringify(doc)}::jsonb,'fixture-owner','fixture-owner','fixture-owner' from public.app_modules where slug='vault'`;
  await db`insert into ${db(area)}.vault_entries("contentItemId","primaryCategoryId")
    values(${item},${item + '-guide'})`;
  await db`insert into ${db(area)}.content_item_tags("contentItemId",tag) values(${item},${label})`;
  if (live)
    await db`update ${db(area)}.content_items set status='published',"publishedAt"=now() where id=${item}`;
}

export async function testPublicRead(context) {
  await seedPublicExample(context, 'published', 'Visible', true);
  await seedPublicExample(context, 'hidden', 'Undisclosed', false);
  const { owner, spaceId } = context;
  const agent = await publicConnection(context, ['read', 'suggest']);
  const internal = await publicConnection(
    context,
    [],
    [{ spaceId, actions: ['read'] }]
  );
  const readOnly = await publicConnection(context, ['read']);
  const query = { target: publicTarget, query: 'reusable' };
  const article = { target: publicTarget, itemId: 'published' };
  await assert.rejects(
    execute(internal, 'search_vault', query),
    status('not_found')
  );
  await assert.rejects(
    execute(internal, 'get_article', article),
    status('not_found')
  );
  await assert.rejects(
    execute(readOnly, 'search_vault', {
      target: publicTarget,
      mode: 'targets',
    }),
    status('not_found')
  );
  const targets = await execute(agent, 'search_vault', {
    target: publicTarget,
    mode: 'targets',
  });
  assert.equal(targets.results.length, 1);
  assert.equal(targets.results[0].categoryId, 'published-guide');
  const browse = { target: publicTarget, mode: 'categories' };
  const listed = await execute(readOnly, 'search_vault', browse);
  assert.deepEqual(
    listed.results.map((category) => category.categoryId),
    ['published', 'published-guide']
  );
  assert.ok(!JSON.stringify(listed).includes('Undisclosed'));
  assert.deepEqual(
    (
      await execute(readOnly, 'search_vault', {
        ...browse,
        categoryId: 'published',
      })
    ).results,
    targets.results
  );
  assert.deepEqual(
    (
      await execute(readOnly, 'search_vault', {
        ...browse,
        query: 'Undisclosed',
      })
    ).results,
    []
  );
  await assert.rejects(
    execute(internal, 'search_vault', browse),
    status('not_found')
  );
  await assert.rejects(
    execute(readOnly, 'search_vault', { ...browse, tags: ['hidden'] }),
    status('invalid')
  );
  const results = await execute(readOnly, 'search_vault', query);
  assert.equal(results.results.length, 1);
  const [hit] = results.results;
  assert.equal(hit.articleType, 'knowledge_article');
  const full = await execute(agent, 'get_article', {
    ...article,
    revisionId: hit.revisionId,
  });
  assert.equal(full.sections.length, 2);
  assert(!JSON.stringify(full).includes('OnlyInEditor'));
  assert(!full.markdown.includes('data-block-id'));
  const part = await execute(agent, 'get_article_section', {
    ...article,
    revisionId: hit.revisionId,
    sectionId: 's2',
  });
  assert.equal(part.markdown, '## Verify\n\nMeasure a sample.');
  for (const itemId of ['hidden', 'missing'])
    await assert.rejects(
      execute(agent, 'get_article', { target: publicTarget, itemId }),
      status('not_found')
    );
  assert.deepEqual(
    (
      await execute(agent, 'search_vault', {
        target: publicTarget,
        query: 'Undisclosed',
      })
    ).results,
    []
  );
  assert.deepEqual(
    (
      await execute(agent, 'search_vault', {
        target: publicTarget,
        query: 'OnlyInEditor',
      })
    ).results,
    []
  );
  assert.deepEqual(
    (
      await execute(agent, 'search_vault', {
        target: publicTarget,
        articleType: 'development_insight',
      })
    ).results,
    []
  );
  await assert.rejects(
    execute(agent, 'search_vault', {
      target: { ...publicTarget, spaceId },
      query: 'example',
    }),
    status('invalid')
  );
  await assert.rejects(
    execute(agent, 'search_vault', {
      target: { kind: 'internal', spaceId },
      query: 'example',
    }),
    status('not_found')
  );
  console.log(
    'Verified public-only search, published categories and protected metadata in',
    owner.stage
  );
}
