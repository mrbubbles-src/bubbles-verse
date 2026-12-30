import 'server-only';

import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';

import type { OAuthConfig, VaultScope } from './config';
import { KnowledgeError } from '../database';
import { scopes } from './config';

let cached:
  { url: string; resolve: ReturnType<typeof createRemoteJWKSet> } | undefined;

function signingKeys(url: URL) {
  if (cached?.url !== url.href) {
    cached = {
      url: url.href,
      resolve: createRemoteJWKSet(url, {
        timeoutDuration: 2500,
        cooldownDuration: 30_000,
        cacheMaxAge: 300_000,
      }),
    };
  }
  return cached.resolve;
}

const lifetime = 600;
const identifier = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[\x21-\x7e]+$/);
const access = z.object({
  sub: z.uuid().toLowerCase(),
  vault_connection_id: z.uuidv4().toLowerCase(),
  jti: identifier,
  iat: z.int().positive(),
  exp: z.int().positive(),
  scope: z
    .string()
    .min(1)
    .max(1024)
    .regex(/^[\x21\x23-\x5b\x5d-\x7e]+(?: [\x21\x23-\x5b\x5d-\x7e]+)*$/),
});

export type OAuthCredential = {
  audience: 'mcp_oauth';
  id: string;
  digest: string;
  scopes: VaultScope[];
  expires: number;
};

/** Accept only short-lived RFC 9068 bearer tokens for this specific client and resource. */
export async function oauthCredential(
  header: string,
  config: OAuthConfig
): Promise<OAuthCredential> {
  const match =
    header.length <= 8192 && /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(header);
  if (!match || !match[1]) throw new KnowledgeError('unauthorized');
  try {
    const { payload } = await jwtVerify(
      match[1],
      async (jws, token) => {
        if (
          !identifier.safeParse(jws.kid).success ||
          'jku' in jws ||
          'jwk' in jws ||
          'x5u' in jws ||
          'x5c' in jws ||
          jws.typ?.toLowerCase().replace(/^application\//, '') !== 'at+jwt'
        )
          throw new KnowledgeError('unauthorized');
        return signingKeys(config.keys)(jws, token);
      },
      {
        algorithms: ['RS256'],
        typ: 'at+jwt',
        issuer: config.issuer,
        audience: config.resource,
        maxTokenAge: lifetime,
      }
    );
    if (
      payload.aud !== config.resource ||
      payload.client_id !== config.clientId ||
      'cnf' in payload
    )
      throw new KnowledgeError('unauthorized');
    const claims = access.parse(payload);
    if (claims.exp <= claims.iat || claims.exp - claims.iat > lifetime)
      throw new KnowledgeError('unauthorized');
    const consent = new Set(claims.scope.split(' '));
    const allowed = scopes.filter((scope) => consent.has(scope));
    if (!allowed.some((scope) => scope !== 'vault:release_internal'))
      throw new KnowledgeError('unauthorized');
    return {
      audience: 'mcp_oauth',
      id: claims.vault_connection_id,
      digest: config.proof(claims.sub, claims.vault_connection_id),
      scopes: allowed,
      expires: claims.exp,
    };
  } catch {
    // The transport must never expose an issuer response, signing key or claim.
    throw new KnowledgeError('unauthorized');
  }
}
