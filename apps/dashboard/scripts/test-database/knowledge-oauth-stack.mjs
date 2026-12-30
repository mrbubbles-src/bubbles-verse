import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { loopbackTls } from '../test-helpers/local-tls.mjs';
import { withFixtureIssuer } from './knowledge-issuer.mjs';
import { checkMetadata } from './knowledge-oauth-http.mjs';
import { example } from './knowledge-submissions.mjs';

/** Trust this disposable loopback certificate in the Dashboard subprocess only. */
export async function withLocalIssuer(run) {
  const working = await mkdtemp(join(tmpdir(), 'vault-issuer-'));
  try {
    const { certFile, tls } = await loopbackTls(working);
    return await withFixtureIssuer(
      async (fixture) => {
        const { settings } = fixture;
        assert.equal(new URL(settings.issuer).protocol, 'https:');
        return run(fixture, {
          NODE_EXTRA_CA_CERTS: certFile,
          VAULT_MCP_OAUTH_ISSUER: settings.issuer,
          VAULT_MCP_OAUTH_JWKS_URL: settings.keys,
          VAULT_MCP_OAUTH_CLIENT_ID: settings.client,
          VAULT_MCP_OAUTH_BINDING_KEY: settings.binding,
        });
      },
      { tls }
    );
  } finally {
    await rm(working, { recursive: true, force: true });
  }
}

export async function testCompiledOAuth({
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
}) {
  await checkMetadata(origin, app, issuer.settings.issuer);
  const issued = await browser('credentials', {
    ...auth,
    audience: 'mcp_oauth',
  });
  assert.deepEqual(Object.keys(issued).sort(), ['credentialId', 'expiresAt']);
  const { credentialId } = issued;
  const mint = (subject, scopes = 'vault:read') =>
    issuer.mint(credentialId, subject, app + '/api/mcp', scopes);
  const read = await mint(ownerId);
  const query = { mode: 'spaces' };
  await tools('search_vault', query, await mint(memberId), 401);
  assert.deepEqual(
    (await tools('search_vault', query, read)).results.map(
      (row) => row.spaceId
    ),
    [spaceId]
  );
  await api('search', query, read, 401);
  const input = { ...example(spaceId), title: 'PrivateMarkerOAuth' };
  const denied = await tools('submit_article', input, read, 403);
  assert.equal(denied.result.isError, true);
  const write = await mint(ownerId, 'vault:suggest vault:release_internal');
  const submission = await tools('submit_article', input, write);
  assert.equal(submission.status, 'pending_review');
  await browser('credentials', { action: 'revoke', credentialId });
  await tools('search_vault', query, read, 401);
  await tools('search_vault', query, await mint(ownerId), 401);
  assert.equal(issuer.keyRequests(), 1);
  console.log(
    'Compiled Dashboard verified OAuth discovery, HTTPS signing keys and live revocation'
  );
  return [credentialId, read, write, submission.proposalId];
}
