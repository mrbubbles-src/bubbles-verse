import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { app, withLocalDashboard } from './dashboard-fixture.mjs';
import { modern } from './knowledge-api.mjs';
import { testCompiledOAuth } from './knowledge-oauth-stack.mjs';
import { assertMissingArticle } from './reader.mjs';

function clients(origin, ownerCookie) {
  const call = async (suffix, body, headers = {}, status = 200) => {
    const response = await fetch(origin + suffix, {
      method: 'POST',
      redirect: 'error',
      headers: {
        host: new URL(app).host,
        'content-type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    assert.equal(response.status, status, suffix);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    return response.json();
  };
  const browser = (resource, body, cookie = ownerCookie, status = 200) =>
    call(
      '/api/vault/knowledge/' + resource,
      body,
      { origin: app, ...(cookie && { cookie }) },
      status
    );
  const api = (path, body, token, status = 200) =>
    call(
      '/api/v1/vault/' + path,
      body,
      { authorization: 'Bearer ' + token },
      status
    );
  const tools = async (name, args, token, status = 200) => {
    const { body, headers } = modern('tools/call', name, args);
    const out = await call(
      '/api/mcp',
      body,
      { ...headers, authorization: 'Bearer ' + token },
      status
    );
    if (status !== 200) return out;
    assert.ok(out.result && !out.result.isError, name);
    return JSON.parse(out.result.content[0].text);
  };

  return { browser, api, tools, call };
}

async function checkPublic(site, hidden, visible) {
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

await withLocalDashboard(
  async ({
    origin,
    site,
    ownerCookie,
    memberCookie,
    memberId,
    ownerId,
    issuer,
  }) => {
    const { browser, api, tools, call } = clients(origin, ownerCookie);
    await browser('spaces', { action: 'list' }, null, 401);
    const { spaceId } = await browser('spaces', {
      action: 'create_space',
      name: 'PrivateMarkerSpace',
    });
    const other = await browser('spaces', {
      action: 'create_space',
      name: 'PrivateMarkerOther',
    });
    await browser('spaces', {
      action: 'add_member',
      spaceId,
      userId: memberId,
      actions: ['read'],
    });
    const list = await browser('spaces', { action: 'list' }, memberCookie);
    assert.equal(list.spaces.length, 1);
    assert.equal(list.spaces[0].id, spaceId);
    await browser(
      'spaces',
      { action: 'categories', spaceId: other.spaceId },
      memberCookie,
      404
    );
    await browser(
      'credentials',
      {
        action: 'issue',
        label: 'PrivateMarkerClient',
        audience: 'api',
        assignments: [{ spaceId, actions: ['suggest'] }],
      },
      memberCookie,
      404
    );
    const auth = {
      action: 'issue',
      label: 'PrivateMarkerClient',
      assignments: [{ spaceId, actions: ['read', 'suggest'] }],
      publicActions: ['read', 'suggest'],
    };
    const mcpKey = await browser('credentials', { ...auth, audience: 'mcp' });
    const apiKey = await browser('credentials', { ...auth, audience: 'api' });
    const toggle = (enabled) =>
      browser('credentials', {
        action: 'set_release',
        credentialId: mcpKey.credentialId,
        spaceId,
        enabled,
      });
    await toggle(true);
    const input = {
      requestId: randomUUID(),
      target: { kind: 'internal', spaceId },
      title: 'PrivateMarkerStudy',
      categoryId: null,
      markdown: '## Symptoms\n\nPrivateMarkerData.',
      description: 'PrivateMarkerSummary',
      reason: 'PrivateMarkerAudit',
      intent: 'internal_if_allowed',
    };
    const direct = await tools('submit_article', input, mcpKey.token);
    assert.equal(direct.status, 'released_internal');
    assert.equal(
      (
        await api(
          'articles/read',
          { target: input.target, itemId: direct.itemId },
          apiKey.token
        )
      ).markdown,
      input.markdown
    );
    await api('search', { mode: 'spaces' }, mcpKey.token, 401);
    await tools('search_vault', { mode: 'spaces' }, apiKey.token, 401);
    await toggle(false);
    const edit = {
      target: input.target,
      requestId: randomUUID(),
      itemId: direct.itemId,
      baseRevisionId: direct.revisionId,
      sectionId: 's1',
      markdown: '## Symptoms\n\nPrivateMarkerNew.',
      reason: 'PrivateMarkerChange',
      intent: 'internal_if_allowed',
    };
    const pending = await tools('submit_update', edit, mcpKey.token);
    assert.equal(pending.status, 'pending_review');
    assert.equal(
      (await browser('inbox', { action: 'inbox', spaceId })).proposals[0]
        .proposalId,
      pending.proposalId
    );
    await browser('inbox', {
      action: 'accept',
      spaceId,
      proposalId: pending.proposalId,
      candidateRevisionId: pending.revisionId,
    });
    const refreshed = await browser(
      'read',
      { target: input.target, itemId: direct.itemId },
      memberCookie
    );
    assert.equal(refreshed.markdown, edit.markdown);
    await browser('credentials', {
      action: 'restrict',
      credentialId: apiKey.credentialId,
      target: input.target,
      remove: 'read',
    });
    await api(
      'articles/read',
      { target: input.target, itemId: direct.itemId },
      apiKey.token,
      404
    );
    const audit = await browser('credentials', {
      action: 'history',
      credentialId: apiKey.credentialId,
    });
    assert.equal(audit.events[0].event, 'read_removed');
    const oauthMarkers = await testCompiledOAuth({
      origin,
      app,
      issuer,
      ownerId,
      memberId,
      auth,
      browser,
      tools,
      api,
      spaceId,
    });
    console.log(
      'Compiled Dashboard passed auth, spaces, MCP, API, downgrade and exact internal acceptance'
    );
    const fields = {
      articleType: 'development_insight',
      categoryId: null,
      title: 'Generic paging',
      description: 'Page close to storage.',
      markdown: '## Recommendation\n\nLimit rows before transfer.',
      tags: ['database'],
    };
    const suggestion = await tools(
      'submit_article',
      {
        target: { kind: 'public' },
        requestId: randomUUID(),
        reason: 'General rule.',
        ...fields,
      },
      mcpKey.token
    );
    assert.equal(suggestion.status, 'pending_review');
    const command = { action: 'preview', proposalId: suggestion.proposalId };
    await browser('publications', command, memberCookie, 404);
    await call(
      '/api/vault/knowledge/publications',
      command,
      {
        origin: app,
        authorization: 'Bearer ' + mcpKey.token,
        cookie: ownerCookie,
      },
      403
    );
    const revision = await browser('publications', {
      action: 'revise',
      proposalId: suggestion.proposalId,
      candidateRevisionId: suggestion.revisionId,
      ...fields,
      categoryId: 'child',
      slug: 'backend/performance/paging',
    });
    const review = await browser('publications', command);
    const accept = {
      action: 'publish',
      proposalId: suggestion.proposalId,
      candidateRevisionId: revision.candidateRevisionId,
      reviewTag: review.reviewTag,
      confirmPublication: true,
    };
    const hidden = [
      ...oauthMarkers,
      'PrivateMarker',
      memberId,
      spaceId,
      other.spaceId,
      direct.itemId,
      direct.revisionId,
      pending.proposalId,
      suggestion.proposalId,
      review.reviewTag,
      mcpKey.token,
      mcpKey.credentialId,
      apiKey.token,
    ];
    await checkPublic(site, hidden, false);
    assert.equal((await browser('publications', accept)).status, 'published');
    await checkPublic(site, hidden, true);
    const found = await tools(
      'search_vault',
      { target: { kind: 'public' }, articleType: 'development_insight' },
      mcpKey.token
    );
    assert.equal(found.results.length, 1);
    await browser('credentials', {
      action: 'revoke',
      credentialId: mcpKey.credentialId,
    });
    await tools('search_vault', { mode: 'spaces' }, mcpKey.token, 401);

    console.log(
      'Verified owner-only publication, private metadata, bilingual pages, public discovery and revocation.'
    );
  }
);
