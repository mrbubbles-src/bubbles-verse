// @vitest-environment node

import {
  beginConnection,
  connectionStatus,
  disconnect,
  getLocalModels,
} from '@/lib/project-texts/local/connection';
import { withLocalAccount } from '@/lib/project-texts/local/store';

import { createHash, randomUUID } from 'node:crypto';
import { chmod, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storage = vi.hoisted(() => ({ home: '' }));
vi.mock('node:os', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:os')>()),
  homedir: () => storage.home,
}));

const issuer = 'https://auth.openai.com';
const resource = 'https://api.openai.com/v1';
const scopes =
  'openid email profile offline_access resource.invoke chatgpt.tokens.use.direct';
const id = randomUUID();
const keys = await generateKeyPair('RS256');
const publicKey = {
  ...(await exportJWK(keys.publicKey)),
  alg: 'RS256',
  kid: 'test',
};
const localFetch = globalThis.fetch;
const models = [{ id: 'small', label: 'Small' }];
const accountFile = () =>
  join(
    storage.home,
    '.config',
    'bubbles-verse',
    'dashboard-chatgpt',
    id + '.json'
  );
const saved = () => readFile(accountFile(), 'utf8');
let options: URLSearchParams;
let subject: string;
let clientId: string;
let nonce: string;
let granted: string;
let catalogStatus: number;
let refreshStatus: number;
let revokeStatus: number;
let duringCatalog: (() => Promise<void>) | undefined;

const tokenCalls: URLSearchParams[] = [];
const revocations: URLSearchParams[] = [];
const modelCalls: string[] = [];

// Only the real loopback handler uses a socket. No request goes to an external provider.
async function provider(input: RequestInfo | URL, init?: RequestInit) {
  const url = String(input);
  if (url === issuer + '/.well-known/jwks.json')
    return Response.json({ keys: [publicKey] });
  if (url === resource + '/models') {
    const bearer = new Headers(init?.headers).get('authorization') ?? '';
    modelCalls.push(bearer);
    await duringCatalog?.();
    return Response.json(
      {
        models: [
          { slug: 'small', display_name: 'Small', visibility: 'list' },
          {
            slug: 'private',
            display_name: 'Not selectable',
            visibility: 'hide',
          },
        ],
      },
      { status: catalogStatus }
    );
  }
  const form = new URLSearchParams(String(init?.body));
  if (url === issuer + '/api/accounts/oauth/revoke') {
    revocations.push(form);
    return new Response('', { status: revokeStatus });
  }
  if (url !== issuer + '/api/accounts/oauth/token')
    throw new Error('Unexpected request');
  tokenCalls.push(form);
  if (form.get('grant_type') === 'refresh_token') {
    return Response.json(
      {
        access_token: 'renewed-token',
        refresh_token: 'renewed-refresh',
        scope: granted,
        expires_in: 3600,
        token_type: 'Bearer',
      },
      { status: refreshStatus }
    );
  }
  const identity = await new SignJWT({
    nonce,
    email: 'owner@example.org',
    email_verified: true,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setAudience(clientId)
    .setIssuer(issuer)
    .setIssuedAt()
    .setExpirationTime('1h')
    .setSubject(subject)
    .sign(keys.privateKey);
  return Response.json({
    access_token: 'test-access',
    refresh_token: 'test-refresh',
    scope: granted,
    expires_in: 3600,
    token_type: 'Bearer',
    id_token: identity,
  });
}

async function start(profileId?: string) {
  const login = new URL(await beginConnection(id, profileId));
  options = login.searchParams;
  nonce = options.get('nonce')!;
  expect(login.origin + login.pathname).toBe(
    issuer + '/api/accounts/authorize'
  );
  const redirect = new URL(options.get('redirect_uri')!);
  expect(redirect.origin).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
  expect(redirect.pathname).toBe('/auth/callback');
  redirect.searchParams.set('state', options.get('state')!);
  redirect.searchParams.set('code', 'test-code');
  if (!profileId) redirect.searchParams.set('client_id', clientId);
  return redirect;
}

function callback(url: URL) {
  return localFetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(3000),
  });
}

async function connectProfile(profileId?: string) {
  const url = await start(profileId);
  const result = await callback(url);
  expect(result.status).toBe(200);
  expect(result.headers.get('cache-control')).toBe('no-store');
  const active = await connectionStatus(id);
  if (active.kind !== 'ready') throw new Error('No active profile');
  return active;
}

async function expire() {
  await withLocalAccount(id, (account) => {
    if (!account.session) throw new Error('Missing session');
    account.session.expiresAt = Date.now() - 1;
  });
}

beforeEach(async () => {
  storage.home = await mkdtemp(join(tmpdir(), 'dashboard-test-'));
  expect(homedir()).toBe(storage.home);
  vi.stubEnv('NODE_ENV', 'development');
  for (const name of [
    'VERCEL',
    'VERCEL_URL',
    'VERCEL_ENV',
    'VERCEL_TARGET_ENV',
  ])
    vi.stubEnv(name, undefined);
  vi.stubGlobal('fetch', provider);
  subject = 'test-owner';
  granted = scopes;
  clientId = 'oaiapp_test';
  catalogStatus = refreshStatus = revokeStatus = 200;
  tokenCalls.length = revocations.length = modelCalls.length = 0;
  duringCatalog = undefined;
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await rm(storage.home, { force: true, recursive: true });
});

describe('development ChatGPT authorization', () => {
  it('checks state, PKCE, signed identity and the actual callback, only revealing a display profile', async () => {
    const url = await start();
    expect(options.get('client_id')).toBe('dynamic_agent_client');
    expect(options.get('ext_agent_host_id')).toMatch(/^urn:uuid:/);
    expect(options.get('scope')?.split(' ').sort()).toEqual(
      scopes.split(' ').sort()
    );
    expect(options.get('resource')).toBe(resource);
    expect(options.get('code_challenge_method')).toBe('S256');
    const invalid = new URL(url);
    invalid.searchParams.set('state', 'another-tab');
    expect((await callback(invalid)).status).toBe(400);
    expect(tokenCalls).toHaveLength(0);
    expect((await callback(url)).ok).toBe(true);
    expect(tokenCalls).toHaveLength(1);
    const form = tokenCalls[0]!;
    expect(form.get('client_id')).toBe(clientId);
    expect(form.get('resource')).toBe(resource);
    expect(form.get('redirect_uri')).toBe(options.get('redirect_uri'));
    expect(form.has('client_secret')).toBe(false);
    expect(
      createHash('sha256')
        .update(form.get('code_verifier')!)
        .digest('base64url')
    ).toBe(options.get('code_challenge'));
    expect((await stat(accountFile())).mode & 0o777).toBe(0o600);
    expect((await stat(dirname(accountFile()))).mode & 0o777).toBe(0o700);
    expect(await saved()).not.toContain('test-code');
    const first = await connectionStatus(id);
    expect(first).toEqual({
      kind: 'ready',
      models,
      welcome: true,
      profile: { id: expect.any(String), label: 'Konto 1 · owner@example.org' },
    });
    expect(await connectionStatus(id)).toEqual({ ...first, welcome: false });
    expect(modelCalls).toEqual(['Bearer test-access', 'Bearer test-access']);
  });

  it.each([
    'denied',
    'wrong issuer',
    'missing client',
    'wrong nonce',
    'different audience',
    'missing plan',
    'missing resource',
  ])('rejects %s without saving any grant', async (reason) => {
    const url = await start();
    if (reason === 'denied') url.searchParams.set('error', 'access_denied');
    if (reason === 'wrong issuer')
      url.searchParams.set('iss', 'https://other.invalid');
    if (reason === 'missing client') url.searchParams.delete('client_id');
    if (reason === 'wrong nonce') nonce = 'other';
    if (reason === 'different audience') clientId = 'oaiapp_elsewhere';
    if (reason === 'missing plan') granted = 'resource.invoke';
    if (reason === 'missing resource') granted = 'chatgpt.tokens.use.direct';
    expect((await callback(url)).status).toBe(400);
    expect(await connectionStatus(id)).toEqual({
      kind: 'disconnected',
      profiles: [],
    });
    expect(await saved()).not.toContain('test-refresh');
    expect(modelCalls).toHaveLength(0);
  });

  it('refreshes near expiry, rotates both tokens and revokes before clearing the active session', async () => {
    const { profile } = await connectProfile();
    await expire();
    expect(await connectionStatus(id)).toMatchObject({
      kind: 'ready',
      models,
      welcome: false,
    });
    expect(tokenCalls.at(-1)?.get('refresh_token')).toBe('test-refresh');
    expect(tokenCalls.at(-1)?.has('scope')).toBe(false);
    expect(modelCalls.at(-1)).toBe('Bearer renewed-token');
    expect(await saved()).not.toContain('test-refresh');
    expect(await disconnect(id, profile.id)).toEqual({
      kind: 'disconnected',
      revocationPending: false,
      profiles: [profile],
    });
    expect(Object.fromEntries(revocations[0]!)).toEqual({
      token: 'renewed-refresh',
      token_type_hint: 'refresh_token',
      client_id: clientId,
    });
    expect(await saved()).not.toContain('renewed-');
    expect(await getLocalModels(id)).toBeNull();
  });

  it('retains the client and host, switches after sign-out and blocks stale tabs', async () => {
    const first = await connectProfile();
    const host = options.get('ext_agent_host_id');
    await disconnect(id, first.profile.id);
    clientId = 'oaiapp_other';
    const second = await connectProfile();
    expect(second.profile.id).not.toBe(first.profile.id);
    expect(options.get('ext_agent_host_id')).toBe(host);
    expect(await getLocalModels(id, first.profile.id)).toBeNull();
    await expect(disconnect(id, first.profile.id)).rejects.toThrow(
      'Profile changed'
    );
    expect((await disconnect(id, second.profile.id)).profiles).toEqual([
      first.profile,
      second.profile,
    ]);
    clientId = 'oaiapp_test';
    subject = 'another-owner';
    expect((await callback(await start(first.profile.id))).status).toBe(400);
    subject = 'test-owner';
    const again = await connectProfile(first.profile.id);
    expect(again).toEqual({ ...first, welcome: false });
    expect(options.get('client_id')).toBe(clientId);
    expect(options.has('agent_name_hint')).toBe(false);
    expect(options.get('ext_agent_host_id')).toBe(host);
  });

  it('discards the catalog if the owner disconnects during loading', async () => {
    const { profile } = await connectProfile();
    duringCatalog = async () => {
      await disconnect(id, profile.id);
    };
    expect(await getLocalModels(id, profile.id)).toBeNull();
  });

  it('lets the owner sign out while the catalog is unavailable', async () => {
    const { profile } = await connectProfile();
    catalogStatus = 503;
    expect(await connectionStatus(id)).toEqual({
      kind: 'ready',
      profile,
      models: [],
      catalogUnavailable: true,
    });
    expect((await disconnect(id, profile.id)).revocationPending).toBe(false);
    expect(await saved()).not.toContain('test-refresh');
  });

  it('cancels the loopback listener without saving credentials', async () => {
    const url = await start();
    expect(await connectionStatus(id)).toMatchObject({
      kind: 'disconnected',
      pending: true,
    });
    await disconnect(id);
    await expect(callback(url)).rejects.toThrow();
    expect(tokenCalls).toHaveLength(0);
    expect(await connectionStatus(id)).toEqual({
      kind: 'disconnected',
      profiles: [],
    });
  });

  it('serializes competing refreshes from separate tabs', async () => {
    const { profile } = await connectProfile();
    await expire();
    const statuses = await Promise.all([
      connectionStatus(id),
      connectionStatus(id),
    ]);
    for (const status of statuses)
      expect(status).toMatchObject({ kind: 'ready', models, profile });
    expect(
      tokenCalls.filter((call) => call.get('grant_type') === 'refresh_token')
    ).toHaveLength(1);
  });

  it.each(['unauthorized', 'expired', 'reduced scope'])(
    'drops %s sessions and never silently switches to the API',
    async (reason) => {
      await connectProfile();
      if (reason === 'unauthorized') catalogStatus = 401;
      else {
        await expire();
        if (reason === 'expired') refreshStatus = 400;
        else granted = 'chatgpt.tokens.use.direct';
      }
      expect(await connectionStatus(id)).toMatchObject({
        kind: 'disconnected',
      });
      expect(await saved()).not.toContain('refresh');
      expect(modelCalls).toHaveLength(reason === 'unauthorized' ? 2 : 1);
    }
  );

  it('reports an unconfirmed remote revocation and still clears the local grant', async () => {
    const { profile } = await connectProfile();
    revokeStatus = 503;
    expect((await disconnect(id, profile.id)).revocationPending).toBe(true);
    expect(revocations).toHaveLength(2);
    expect(await saved()).not.toContain('test-refresh');
  });

  it('refuses insecure storage permissions, invalid paths and any hosted environment', async () => {
    await expect(connectionStatus('../')).rejects.toThrow();
    await connectionStatus(id);
    await chmod(accountFile(), 0o644);
    await expect(connectionStatus(id)).rejects.toThrow('Unsafe');
    vi.stubEnv('VERCEL_ENV', 'production');
    await expect(beginConnection(id)).rejects.toThrow('Local development only');
  });
});
