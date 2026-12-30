import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';

/** A single synthetic client and grant. No users, persistent state or registration. */
export function authorizationFixture({ cimd = false, refresh = false } = {}) {
  const initialLifetime = refresh ? 1 : 300;
  let pending;
  let renewal;
  let renewals = 0;
  let exchanged = false;
  function consent(request, settings, grant, allowed) {
    const url = new URL(request);
    assert.equal(url.origin, settings.issuer);
    assert.equal(url.pathname, '/authorize');
    const query = url.searchParams;
    assert.equal(query.get('client_id'), settings.client);
    assert.equal(query.get('response_type'), 'code');
    assert.equal(query.get('code_challenge_method'), 'S256');
    assert.match(query.get('code_challenge'), /^[a-zA-Z0-9_-]{43}$/);
    assert.ok(query.get('state'));
    assert.equal(query.get('resource'), grant.resource);
    const scope = query.get('scope');
    assert.ok(scope);
    assert.deepEqual(scope.split(' ').sort(), [...grant.scopes].sort());
    const redirect = query.get('redirect_uri');
    const callback = new URL(redirect);
    assert.equal(callback.protocol, 'http:');
    assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(callback.hostname));
    assert.ok(
      !callback.username &&
        !callback.password &&
        !callback.hash &&
        !callback.search
    );
    callback.searchParams.set('iss', settings.issuer);
    callback.searchParams.set('state', query.get('state'));
    if (allowed) {
      const code = randomUUID();
      pending = {
        code,
        redirect,
        scope,
        challenge: query.get('code_challenge'),
        ...grant,
      };
      callback.searchParams.set('code', code);
    } else {
      callback.searchParams.set('error', 'access_denied');
    }
    return callback.href;
  }

  async function handle(request, settings, mint) {
    const url = new URL(request.url);
    const { issuer, client } = settings;
    if (
      request.method === 'GET' &&
      url.pathname === '/.well-known/oauth-authorization-server'
    ) {
      return Response.json({
        issuer,
        authorization_endpoint: issuer + '/authorize',
        token_endpoint: issuer + '/token',
        scopes_supported: ['vault:read', 'vault:suggest'],
        response_types_supported: ['code'],
        grant_types_supported: refresh
          ? ['authorization_code', 'refresh_token']
          : ['authorization_code'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'],
        authorization_response_iss_parameter_supported: true,
        ...(cimd && { client_id_metadata_document_supported: true }),
      });
    }
    if (request.method !== 'POST' || url.pathname !== '/token')
      return new Response(null, { status: 404 });
    const body = new URLSearchParams(await request.text());
    if (refresh && body.get('grant_type') === 'refresh_token') {
      if (
        !renewal ||
        body.get('refresh_token') !== renewal.token ||
        body.get('client_id') !== client ||
        request.headers.has('authorization') ||
        body.get('resource') !== renewal.grant.resource ||
        (body.has('scope') &&
          body.get('scope').split(' ').sort().join(' ') !==
            [...renewal.grant.scopes].sort().join(' '))
      )
        return Response.json({ error: 'invalid_grant' }, { status: 400 });
      renewals++;
      return issue(mint, renewal.grant, 300);
    }
    const grant = pending;
    pending = undefined;
    const verifier = body.get('code_verifier') ?? '';
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    if (
      !grant ||
      request.headers.has('authorization') ||
      body.get('grant_type') !== 'authorization_code' ||
      body.get('resource') !== grant.resource ||
      body.get('client_id') !== client ||
      body.get('redirect_uri') !== grant.redirect ||
      body.get('code') !== grant.code ||
      !/^[\w.~-]{43,128}$/.test(verifier) ||
      challenge !== grant.challenge
    ) {
      return Response.json({ error: 'invalid_grant' }, { status: 400 });
    }
    exchanged = true;
    return issue(mint, grant, initialLifetime);
  }

  async function issue(mint, grant, lifetime) {
    const token = refresh ? randomUUID() : null;
    if (token) renewal = { token, grant };
    const access_token = await mint(
      grant.id,
      grant.userId,
      grant.resource,
      grant.scope,
      {},
      lifetime
    );
    return Response.json(
      {
        access_token,
        token_type: 'Bearer',
        scope: grant.scope,
        expires_in: lifetime,
        ...(token && { refresh_token: token }),
      },
      {
        headers: { 'cache-control': 'no-store', pragma: 'no-cache' },
      }
    );
  }
  return {
    consent,
    handle,
    initialLifetime,
    exchanged: () => exchanged,
    renewals: () => renewals,
  };
}
