import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { modern } from './knowledge-api.mjs';
import { connection } from './knowledge-credentials.mjs';
import { withLocalAgent } from './knowledge-http.mjs';
import { withFixtureIssuer } from './knowledge-issuer.mjs';
import { insight } from './knowledge-public-proposals.mjs';
import { correction, example } from './knowledge-submissions.mjs';

export const discoveryPath = '/.well-known/oauth-protected-resource/api/mcp';

export async function checkMetadata(origin, canonical, issuer) {
  const response = await fetch(origin + discoveryPath, {
    headers: { host: new URL(canonical).host },
    redirect: 'error',
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await response.json(), {
    resource: canonical + '/api/mcp',
    authorization_servers: [issuer],
    bearer_methods_supported: ['header'],
    scopes_supported: ['vault:read'],
  });
}

function rpcAt(origin) {
  return async (token, name, args, expected = 200, path = '/api/mcp') => {
    const { body, headers } = modern(
      name ? 'tools/call' : 'tools/list',
      name,
      args
    );
    const response = await fetch(origin + path, {
      method: 'POST',
      headers: {
        ...headers,
        'content-type': 'application/json',
        ...(token && { authorization: 'Bearer ' + token }),
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(response.status, expected, name ?? 'tools/list');
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    const challenge = response.headers.get('www-authenticate');
    const output = await response.json();
    if (token) assert.ok(!JSON.stringify(output).includes(token));
    if (expected === 401) {
      assert.deepEqual(output, { error: 'unauthorized' });
      return challenge;
    }
    const { result } = output;
    if (expected === 403) {
      assert.equal(result.isError, true);
      assert.deepEqual(result._meta['mcp/www_authenticate'], [challenge]);
      assert.match(challenge, /error="insufficient_scope"/);
      assert.match(challenge, /error_description="/);
      return challenge;
    }
    assert.equal(challenge, null);
    return name ? JSON.parse(result.content[0].text) : result.tools;
  };
}

async function exercise(context, origin, { mint, settings, keyRequests }) {
  const { owner, member, spaceId, other } = context;
  const rpc = rpcAt(origin);
  const resource = origin + '/api/mcp';
  await checkMetadata(origin, origin, settings.issuer);
  for (const [suffix, headers] of [
    ['?invalid=1', {}],
    ['', { 'x-forwarded-host': 'unexpected.test' }],
    ['', { origin: 'https://other.example.test' }],
  ]) {
    const response = await fetch(origin + discoveryPath + suffix, { headers });
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: 'not_found' });
  }
  assert.equal(
    await rpc(null, null, null, 401),
    'Bearer resource_metadata="' +
      origin +
      discoveryPath +
      '", scope="vault:read"'
  );
  const { credentialId } = await connection(owner, {
    action: 'issue',
    label: 'OAuth HTTP',
    audience: 'mcp_oauth',
    assignments: [{ spaceId, actions: ['read', 'suggest'] }],
    publicActions: ['read', 'suggest'],
  });
  const token = (scope, claims = {}) =>
    mint(credentialId, owner.principal.userId, resource, scope, claims);
  const read = 'vault:read';
  const edit = 'vault:read vault:suggest';
  const full =
    edit + ' vault:release_internal vault:public:read vault:public:suggest';
  for (const claims of [
    { client_id: 'different' },
    { sub: member.principal.userId },
    { aud: origin + '/api/v1/vault' },
    { vault_connection_id: randomUUID() },
  ]) {
    assert.match(
      await rpc(await token(full, claims), null, null, 401),
      /error="invalid_token"/
    );
  }
  const access = await token(read);
  assert.equal(
    await rpc(access, null, null, 401, '/api/v1/vault/search'),
    'Bearer realm="coding-vault"'
  );
  const tools = await rpc(access);
  assert.equal(tools.length, 5);
  for (const tool of tools) {
    const schemes = tool._meta.securitySchemes;
    assert.ok(schemes.length);
    assert.ok(
      schemes.every(
        (s) =>
          s.type === 'oauth2' && !s.scopes.includes('vault:release_internal')
      )
    );
  }
  assert.ok(!JSON.stringify(tools).includes(credentialId));
  const spaces = await rpc(access, 'search_vault', { mode: 'spaces' });
  assert.deepEqual(
    spaces.results.map((row) => row.spaceId),
    [spaceId]
  );
  const input = example(spaceId);
  assert.match(
    await rpc(access, 'submit_article', input, 403),
    /scope="vault:suggest"/
  );
  assert.match(
    await rpc(access, 'submit_article', insight(), 403),
    /scope="vault:public:suggest"/
  );
  assert.match(
    await rpc(
      access,
      'search_vault',
      { mode: 'targets', target: input.target },
      403
    ),
    /scope="vault:suggest"/
  );
  const direct = await token(full);
  assert.deepEqual(
    await rpc(direct, 'submit_article', example(other.spaceId)),
    { error: 'not_found' }
  );
  const toggle = (enabled) =>
    connection(owner, {
      action: 'set_release',
      credentialId,
      spaceId,
      enabled,
    });
  await toggle(true);
  assert.equal(
    (await rpc(await token(edit), 'submit_article', example(spaceId))).status,
    'pending_review'
  );
  const released = await rpc(direct, 'submit_article', input);
  assert.equal(released.status, 'released_internal');
  const renewed = await token(full);
  assert.notEqual(renewed, direct);
  assert.deepEqual(await rpc(renewed, 'submit_article', input), released);
  const update = correction(input.target, released);
  assert.match(
    await rpc(access, 'submit_update', update, 403),
    /scope="vault:read vault:suggest"/
  );
  await toggle(false);
  assert.equal(
    (await rpc(renewed, 'submit_update', update)).status,
    'pending_review'
  );
  assert.equal(
    (await rpc(renewed, 'submit_article', insight())).status,
    'pending_review'
  );
  await connection(owner, { action: 'revoke', credentialId });
  assert.match(await rpc(renewed, null, null, 401), /error="invalid_token"/);
  assert.match(
    await rpc(await token(full), null, null, 401),
    /error="invalid_token"/
  );
  assert.equal(keyRequests(), 1);
}

export async function testOAuthHttp(context) {
  await withLocalAgent(context, async (origin) => {
    const response = await fetch(origin + discoveryPath);
    assert.equal(response.status, 404);
    assert.equal(
      await rpcAt(origin)(null, null, null, 401),
      'Bearer realm="coding-vault"'
    );
  });
  await withFixtureIssuer((issuer) =>
    withLocalAgent(
      context,
      (origin) => exercise(context, origin, issuer),
      issuer.settings
    )
  );
  console.log(
    'Verified MCP resource discovery, signed tokens, scope challenges and renewal over loopback'
  );
}
