import assert from 'node:assert/strict';

import { assertMissingArticle } from './reader.mjs';

export async function testProposalHistory(
  browser,
  memberCookie,
  suggestion,
  revision,
  ownerId
) {
  const proposalId = suggestion.proposalId;
  const history = { action: 'history', proposalId };
  const compare = {
    action: 'compare',
    proposalId,
    revisionId: revision.candidateRevisionId,
  };
  for (const command of [history, compare])
    await browser('publications', command, memberCookie, 404);
  const archive = await browser('publications', history);
  assert.equal(archive.status, 'pending_review');
  assert.equal(archive.revisions[0].actorId, ownerId);
  assert.equal(archive.revisions[0].credentialId, null);
  const editions = await browser('publications', compare);
  assert.equal(editions.selected.revisionId, revision.candidateRevisionId);
  assert.equal(editions.previous.revisionId, suggestion.revisionId);
  assert.equal(editions.previous.slug, null);
  assert.equal(editions.selected.slug, 'backend/performance/paging');
  assert.ok(!('reviewTag' in editions));
  return [
    proposalId,
    ownerId,
    revision.candidateRevisionId,
    suggestion.revisionId,
  ];
}

export async function testPublishedReference({
  browser,
  tools,
  api,
  auth,
  spaceId,
  itemId,
  token,
  memberCookie,
}) {
  const pair = { spaceId, itemId };
  const preview = {
    action: 'preview_reference',
    ...pair,
    slug: 'backend/performance/paging',
  };
  await browser('inbox', preview, memberCookie, 404);
  const { publicItemId, publicRevisionId, currentRevisionId } = await browser(
    'inbox',
    preview
  );
  const internal = {
    target: { kind: 'internal', spaceId },
    itemId,
    includeReferences: true,
    outlineOnly: true,
  };
  const published = { target: { kind: 'public' }, itemId: publicItemId };
  const before = await tools('get_article', published, token);
  assert.deepEqual(
    (await tools('get_article', internal, token)).references,
    []
  );
  const { referenceId } = await browser('inbox', {
    ...pair,
    action: 'link_public',
    publicItemId,
    publicRevisionId,
    currentRevisionId,
  });
  assert.ok(referenceId);
  const linked = await tools('get_article', internal, token);
  assert.deepEqual(linked.references, [
    {
      itemId: publicItemId,
      revisionId: publicRevisionId,
      title: before.title,
      slug: preview.slug,
      articleType: 'development_insight',
    },
  ]);
  assert.deepEqual(await tools('get_article', published, token), before);
  assert.deepEqual(await browser('read', internal, memberCookie), linked);
  const issued = await browser('credentials', { ...auth, audience: 'api' });
  assert.deepEqual(await api('articles/read', internal, issued.token), linked);
  await browser('credentials', {
    action: 'restrict',
    credentialId: issued.credentialId,
    target: published.target,
    remove: 'read',
  });
  assert.deepEqual(
    (await api('articles/read', internal, issued.token)).references,
    []
  );
  await browser('credentials', {
    action: 'revoke',
    credentialId: issued.credentialId,
  });
  console.log(
    'Verified private-only article references through session, API and MCP'
  );
  return [referenceId, currentRevisionId, issued.credentialId, issued.token];
}

export async function checkPublic(site, hidden, visible) {
  const slug = '/vault/backend/performance/paging';
  async function read(suffix, flight = false) {
    const res = await fetch(site + suffix + (flight ? '?_rsc' : ''), {
      headers: flight ? { RSC: '1' } : {},
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    const headers = JSON.stringify([...res.headers]);
    if (
      hidden.some((marker) => text.includes(marker) || headers.includes(marker))
    )
      throw new Error('Unexpected protected field in ' + suffix);
    if (!visible) {
      assert(!text.includes('Limit rows before transfer.'));
      assert(!text.includes('Generic paging'));
    }
    if (flight)
      assert.match(res.headers.get('content-type'), /text\/x-component/);
    return { status: res.status, text };
  }
  for (const suffix of [
    '/sitemap.xml',
    '/robots.txt',
    '/llms.txt',
    '/de/guide.md',
    '/en/guide.md',
    '/api/vault/categories',
    '/de/vault',
    '/en/vault',
    '/de' + slug,
    '/en' + slug,
  ]) {
    const html = await read(suffix);
    if (suffix === '/sitemap.xml')
      assert.equal(html.text.includes(slug), visible);
    if (!suffix.endsWith(slug)) {
      assert.equal(html.status, 200, suffix);
      continue;
    }
    const rsc = await read(suffix, true);
    const card = await fetch(site + '/api/og' + suffix, {
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(card.status, visible ? 200 : 404);
    const bytes = await card.arrayBuffer();
    if (!visible) {
      assert.equal(bytes.byteLength, 0);
      assertMissingArticle(html, rsc);
      continue;
    }
    assert.match(card.headers.get('content-type'), /^image\//);
    for (const result of [html, rsc]) {
      assert.equal(result.status, 200);
      assert(result.text.includes('Generic paging'));
      assert(result.text.includes('Limit rows before transfer.'));
    }
  }
}
