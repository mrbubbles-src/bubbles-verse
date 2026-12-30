import { randomUUID } from 'node:crypto';

import { serve } from 'bun';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

import { oauthSettings } from './knowledge-oauth-consent.mjs';

/** Test-only issuer. Its signing key and all token material stay in this process and its loopback clients. */
export async function withFixtureIssuer(run, { tls, handle, client } = {}) {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const kid = randomUUID();
  const key = {
    ...(await exportJWK(publicKey)),
    kid,
    alg: 'RS256',
    use: 'sig',
  };
  let keyRequests = 0;
  const server = serve({
    tls,
    hostname: '127.0.0.1',
    port: 0,
    development: false,
    fetch(request) {
      if (
        request.method === 'GET' &&
        new URL(request.url).pathname === '/jwks' &&
        !request.headers.has('authorization')
      ) {
        keyRequests++;
        return Response.json({ keys: [key] });
      }
      if (handle) return handle(request, settings, mint);
      return new Response(null, { status: 404 });
    },
  });
  const settings = {
    ...oauthSettings(server.url.origin),
    ...(client && { client }),
  };
  const mint = (
    connectionId,
    userId,
    resource,
    scope,
    extra = {},
    lifetime = 300
  ) =>
    new SignJWT({
      vault_connection_id: connectionId,
      client_id: settings.client,
      sub: userId,
      iss: settings.issuer,
      aud: resource,
      scope,
      ...extra,
    })
      .setProtectedHeader({ typ: 'at+jwt', alg: 'RS256', kid })
      .setJti(randomUUID())
      .setIssuedAt()
      .setExpirationTime(Math.floor(Date.now() / 1000) + lifetime)
      .sign(privateKey);
  try {
    await run({ settings, mint, keyRequests: () => keyRequests });
  } finally {
    await server.stop(true);
  }
}
