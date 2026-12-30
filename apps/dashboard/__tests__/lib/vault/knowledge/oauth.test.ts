import type { JWTPayload } from 'jose';

import { oauthConfig } from '@/lib/vault/knowledge/oauth/config';
import { oauthCredential } from '@/lib/vault/knowledge/oauth/token';

import { randomBytes, randomUUID } from 'node:crypto';

import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const origin = 'https://vault.example.test';
const issuer = 'https://id.example.test/issuer';
const client = 'mcp-test';
const secret = randomBytes(32).toString('hex');
const subject = randomUUID();
const id = randomUUID();
const now = Math.floor(Date.now() / 1000);
const resource = origin + '/api/mcp';
const keysUrl = issuer + '/keys';
const request = vi.fn();
let signingKey: CryptoKey;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  signingKey = privateKey;
  const key = {
    ...(await exportJWK(publicKey)),
    kid: 'active',
    alg: 'RS256',
    use: 'sig',
  };
  request.mockImplementation(async () => Response.json({ keys: [key] }));
});

beforeEach(() => {
  vi.stubGlobal('fetch', request);
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('VERCEL_TARGET_ENV', '');
  vi.stubEnv('NEXT_PUBLIC_APP_URL', origin);
  vi.stubEnv('VAULT_AGENT_DATABASE_URL', 'postgresql://test@localhost/test');
  vi.stubEnv('VAULT_MCP_OAUTH_ISSUER', issuer);
  vi.stubEnv('VAULT_MCP_OAUTH_JWKS_URL', keysUrl);
  vi.stubEnv('VAULT_MCP_OAUTH_BINDING_KEY', secret);
  vi.stubEnv('VAULT_MCP_OAUTH_CLIENT_ID', client);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function config() {
  const result = oauthConfig('production');
  if (!result) throw new Error('Missing fixture configuration');
  return result;
}

async function token(
  overrides: JWTPayload = {},
  headers = {},
  key = signingKey
) {
  const jwt = await new SignJWT({
    aud: resource,
    iss: issuer,
    sub: subject,
    jti: randomUUID(),
    iat: now,
    exp: now + 300,
    client_id: client,
    vault_connection_id: id,
    scope: 'openid vault:read profile vault:public:suggest',
    ...overrides,
  })
    .setProtectedHeader({
      alg: 'RS256',
      kid: 'active',
      typ: 'at+jwt',
      ...headers,
    })
    .sign(key);
  return 'Bearer ' + jwt;
}

describe('MCP OAuth trust boundaries', () => {
  it.each([
    ['VERCEL_ENV', 'preview'],
    ['VERCEL_TARGET_ENV', 'staging'],
    ['VAULT_AGENT_DATABASE_URL', ''],
    ['VAULT_AGENT_DATABASE_URL', 'https://test@localhost/test'],
    ['VAULT_AGENT_DATABASE_URL', 'postgresql://localhost/test'],
    ['VAULT_MCP_OAUTH_ISSUER', ''],
    ['VAULT_MCP_OAUTH_CLIENT_ID', ' '],
    ['VAULT_MCP_OAUTH_BINDING_KEY', 'short'],
    ['VAULT_MCP_OAUTH_JWKS_URL', 'https://foreign.example.test/keys'],
    ['VAULT_MCP_OAUTH_JWKS_URL', keysUrl + '?token=forbidden'],
    ['VAULT_MCP_OAUTH_ISSUER', issuer + '#wrong'],
    ['VAULT_MCP_OAUTH_ISSUER', 'https://user@id.example.test/issuer'],
    ['NEXT_PUBLIC_APP_URL', 'http://127.0.0.1:8080'],
    ['NEXT_PUBLIC_APP_URL', origin + '/other'],
  ])(
    'stays disabled with an unsafe or missing setting (%s, case %#)',
    (name, value) => {
      vi.stubEnv(name, value);
      expect(oauthConfig('production')).toBeNull();
    }
  );

  it('only accepts local cleartext endpoints in local development', () => {
    vi.stubEnv('VERCEL', '');
    vi.stubEnv('VERCEL_ENV', '');
    vi.stubEnv('VERCEL_URL', '');
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://127.0.0.1:3004');
    vi.stubEnv('VAULT_MCP_OAUTH_ISSUER', 'http://localhost:9000');
    vi.stubEnv('VAULT_MCP_OAUTH_JWKS_URL', 'http://localhost:9000/keys');
    expect(oauthConfig('development')?.resource).toBe(
      'http://127.0.0.1:3004/api/mcp'
    );
    expect(oauthConfig('production')).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://external.example.test');
    expect(oauthConfig('development')).toBeNull();
  });

  it('projects only the signed, recognized consent and server-side binding', async () => {
    const expected = {
      audience: 'mcp_oauth',
      id,
      digest: config().proof(subject, id),
      scopes: ['vault:read', 'vault:public:suggest'],
      expires: now + 300,
    };
    expect(await oauthCredential(await token(), config())).toEqual(expected);
    expect(
      await oauthCredential(
        await token({}, { typ: 'application/at+jwt' }),
        config()
      )
    ).toEqual(expected);
    expect(request).toHaveBeenCalledTimes(1);
    expect(String(request.mock.calls[0]?.[0])).toBe(keysUrl);
    expect(request.mock.calls[0]?.[1]).toMatchObject({ redirect: 'manual' });
    expect(config().proof(randomUUID(), id)).not.toBe(expected.digest);
    expect(config().proof(subject, randomUUID())).not.toBe(expected.digest);
    vi.stubEnv('VAULT_MCP_OAUTH_BINDING_KEY', randomBytes(32).toString('hex'));
    expect(config().proof(subject, id)).not.toBe(expected.digest);
  });

  it.each([
    { aud: [resource] },
    { aud: [resource, 'another'] },
    { aud: resource + '/' },
    { iss: origin },
    { sub: 'placeholder' },
    { client_id: 'other' },
    { client_id: undefined },
    { jti: undefined },
    { vault_connection_id: undefined },
    { vault_connection_id: 'invalid' },
    { scope: 'vault:release_internal' },
    { scope: 'vault:readonly' },
    { scope: 'vault:read  vault:suggest' },
    { cnf: { jkt: 'sender-constrained' } },
    { exp: now - 1 },
    { exp: now + 601 },
    { exp: undefined },
    { iat: now + 60 },
    { iat: undefined },
    { nbf: now + 120 },
  ])('rejects invalid access claims (case %#)', async (claims) => {
    await expect(
      oauthCredential(await token(claims), config())
    ).rejects.toMatchObject({ reason: 'unauthorized' });
  });

  it.each([
    { typ: 'JWT' },
    { typ: undefined },
    { kid: 'untrusted' },
    { kid: undefined },
    { jku: origin },
    { jwk: {} },
    { x5u: origin },
    { x5c: [] },
  ])(
    'rejects invalid or externally selected keys and token types (case %#)',
    async (headers) => {
      await expect(
        oauthCredential(await token({}, headers), config())
      ).rejects.toMatchObject({ reason: 'unauthorized' });
    }
  );

  it('rejects a signature from an unrelated authority even for a known key ID', async () => {
    const { privateKey } = await generateKeyPair('RS256');
    await expect(
      oauthCredential(await token({}, {}, privateKey), config())
    ).rejects.toMatchObject({ reason: 'unauthorized' });
  });
});
