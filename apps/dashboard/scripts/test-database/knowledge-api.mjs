import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { connection } from './knowledge-credentials.mjs';
import { withLocalAgent } from './knowledge-http.mjs';
import { correction, example } from './knowledge-submissions.mjs';

export const issueFor = ({ member, spaceId }, audience) =>
  connection(member, {
    action: 'issue',
    label: 'Synthetic client',
    audience,
    assignments: [{ spaceId, actions: ['read', 'suggest'] }],
  });

export function modern(method, name, args) {
  const version = '2026-07-28';
  return {
    headers: {
      accept: 'application/json, text/event-stream',
      'mcp-method': method,
      'mcp-protocol-version': version,
      ...(name && { 'mcp-name': name }),
    },
    body: {
      jsonrpc: '2.0',
      id: 1,
      method,
      params: {
        _meta: {
          'io.modelcontextprotocol/protocolVersion': version,
          'io.modelcontextprotocol/clientCapabilities': {},
          'io.modelcontextprotocol/clientInfo': {
            name: 'fixture',
            version: '1.0',
          },
        },
        name,
        arguments: args,
      },
    },
  };
}

export async function exerciseApi(context, origin) {
  const { member, owner, spaceId, other } = context;
  const api = await issueFor(context, 'api');
  const mcp = await issueFor(context, 'mcp');
  const target = { kind: 'internal', spaceId };
  const post = async (path, token, body, headers = {}, expected = 200) => {
    const response = await fetch(origin + path, {
      method: 'POST',
      redirect: 'error',
      headers: {
        'content-type': 'application/json',
        ...(token && { authorization: 'Bearer ' + token }),
        ...headers,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(response.status, expected, path);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    if (expected === 401)
      assert(response.headers.get('www-authenticate')?.startsWith('Bearer'));
    const output = await response.json();
    if (token) assert(!JSON.stringify(output).includes(token));
    return output;
  };
  const callApi = (path, body, status = 200) =>
    post('/api/v1/vault/' + path, api.token, body, {}, status);
  const rpc = (method, name, args, status = 200) => {
    const { headers, body } = modern(method, name, args);
    return post('/api/mcp', mcp.token, body, headers, status);
  };
  const call = async (name, args) => {
    const { result } = await rpc('tools/call', name, args);
    return JSON.parse(result.content[0].text);
  };
  const search = '/api/v1/vault/search';
  const spaces = { mode: 'spaces' };
  await post(search, null, spaces, {}, 401);
  await post(search, mcp.token, spaces, {}, 401);
  await post('/api/mcp', api.token, spaces, {}, 401);
  await post(search, api.token, spaces, { cookie: 'session=example' }, 403);
  await post(
    search,
    api.token,
    spaces,
    { origin: 'https://invalid.example' },
    403
  );
  await post(
    search,
    api.token,
    spaces,
    { 'x-forwarded-host': 'invalid.example' },
    403
  );
  await post(search + '?query=hidden', api.token, spaces, {}, 403);
  await post(search, api.token, { query: 'a'.repeat(100_000) }, {}, 400);
  const altered =
    api.token.slice(0, -1) + (api.token.endsWith('0') ? '1' : '0');
  await post(search, altered, spaces, {}, 401);
  await post('/api/mcp', mcp.token, [modern('tools/list').body], {}, 400);
  const list = await rpc('tools/list');
  const names = list.result.tools.map((tool) => tool.name).sort();
  assert.deepEqual(names, [
    'get_article',
    'get_article_section',
    'search_vault',
    'submit_article',
    'submit_update',
  ]);
  assert(!JSON.stringify(list).includes(spaceId));
  assert.deepEqual(
    await call('search_vault', spaces),
    await callApi('search', spaces)
  );
  assert.equal(
    (
      await call('search_vault', {
        target: { kind: 'internal', spaceId: other.spaceId },
        query: 'query',
      })
    ).error,
    'not_found'
  );

  const toggle = (enabled) =>
    connection(owner, {
      action: 'set_release',
      credentialId: mcp.credentialId,
      spaceId,
      enabled,
    });
  await toggle(true);
  const input = { ...example(spaceId), title: 'Fresh marker' };
  await callApi('submissions', { ...input, status: 'published' }, 400);
  const created = await call('submit_article', input);
  assert.equal(created.status, 'released_internal');
  assert.deepEqual(await call('submit_article', input), created);
  const { itemId, revisionId } = created;
  const item = { target, itemId, revisionId };
  const section = { ...item, sectionId: 's2' };
  assert.deepEqual(
    await call('get_article', item),
    await callApi('articles/read', item)
  );
  assert.deepEqual(
    await call('get_article_section', section),
    await callApi('articles/section', section)
  );
  const pending = await callApi('submissions', {
    ...input,
    requestId: randomUUID(),
  });
  assert.equal(pending.status, 'pending_review');
  await callApi('articles/read', { target, itemId: pending.itemId }, 404);
  const query = { target, query: 'Fresh marker' };
  const matches = await callApi('search', query);
  assert.equal(matches.results.length, 1);
  assert.equal(matches.results[0].itemId, itemId);
  const update = correction(target, created);
  assert.equal(
    (await callApi('submissions/updates', update)).status,
    'pending_review'
  );
  const changed = await call('submit_update', update);
  assert.equal(changed.status, 'released_internal');
  await callApi('articles/section', section, 409);
  await toggle(false);
  assert.equal(
    (await call('submit_article', example(spaceId))).status,
    'pending_review'
  );
  assert.equal(
    (await call('submit_update', correction(target, changed))).status,
    'pending_review'
  );
  assert.equal(
    (await call('get_article', { target, itemId })).revisionId,
    changed.revisionId
  );
  await connection(member, {
    action: 'revoke',
    credentialId: mcp.credentialId,
  });
  await rpc('tools/call', 'submit_article', input, 401);
  await rpc('tools/list', undefined, undefined, 401);
  assert.equal((await callApi('search', query)).results.length, 1);
  await connection(owner, { action: 'revoke', credentialId: api.credentialId });
  await callApi('search', query, 401);
  console.log(
    'Verified HTTP boundaries and the five API and MCP operations in',
    owner.stage
  );
}

export const testApi = (context) =>
  withLocalAgent(context, (origin) => exerciseApi(context, origin));
