import { KnowledgeError } from '@/lib/vault/knowledge/database';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/vault/knowledge/spaces/route';

const { identity, run, client } = vi.hoisted(() => ({
  identity: vi.fn(),
  run: vi.fn(),
  client: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({ verifiedDashboardIdentity: identity }));
vi.mock('@/lib/vault/knowledge/spaces', () => ({ runSpaceCommand: run }));
vi.mock('@/lib/vault/knowledge/database', async (load) => ({
  ...(await load<typeof import('@/lib/vault/knowledge/database')>()),
  knowledgeClient: client,
}));

const origin = 'https://dashboard.example.test';
const id = '845afdb8-d870-4f4a-9c36-46f38875fa53';
const sessionId = 'de7d3529-8bae-4234-9b99-9201cc318ba7';
function request(
  data: unknown = { action: 'list' },
  headers: Record<string, string> = {},
  query = ''
) {
  return new Request(origin + '/api/vault/knowledge/spaces' + query, {
    method: 'POST',
    headers: {
      host: new URL(origin).host,
      origin,
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(data),
  });
}

describe('session-only knowledge commands', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', origin);
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('VERCEL_TARGET_ENV', 'production');
    vi.stubEnv(
      'VAULT_KNOWLEDGE_DATABASE_URL',
      'postgres://restricted@localhost/test'
    );
    client.mockReturnValue('dedicated');
    identity.mockResolvedValue({
      status: 200,
      principal: { userId: id, sessionId, email: 'private@example.invalid' },
    });
    run.mockResolvedValue({ spaces: [] });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it('resolves server identity and stage and never caches a result', async () => {
    const result = await POST(
      request({ action: 'create_space', name: '  Project  ' })
    );
    expect(result.status).toBe(200);
    expect(result.headers.get('cache-control')).toBe('private, no-store');
    expect(result.headers.get('x-robots-tag')).toContain('noindex');
    expect(run).toHaveBeenCalledWith(
      {
        stage: 'production',
        client: 'dedicated',
        principal: { userId: id, sessionId },
      },
      { action: 'create_space', name: 'Project' }
    );
    expect(await result.json()).toEqual({ spaces: [] });
  });
  it('stays closed for previews and absent dedicated credentials', async () => {
    vi.stubEnv('VERCEL_TARGET_ENV', 'preview');
    expect((await POST(request())).status).toBe(404);
    vi.stubEnv('VERCEL_TARGET_ENV', 'production');
    vi.stubEnv('VAULT_KNOWLEDGE_DATABASE_URL', '');
    expect((await POST(request())).status).toBe(404);
    expect(identity).not.toHaveBeenCalled();
    expect(client).not.toHaveBeenCalled();
  });
  it('rejects other origins, ambiguous hosts, bearer fallback and query parameters before processing', async () => {
    for (const input of [
      request(undefined, { origin: 'https://other.invalid' }),
      request(undefined, { origin: '' }),
      request(undefined, { host: 'other.invalid' }),
      request(undefined, { 'x-forwarded-host': 'other.invalid' }),
      request(undefined, { 'sec-fetch-site': 'same-site' }),
      request(undefined, { authorization: 'Bearer invalid' }),
      request(undefined, {}, '?spaceId=' + id),
    ]) {
      expect((await POST(input)).status).toBe(403);
      expect(input.bodyUsed).toBe(false);
    }
    expect(identity).not.toHaveBeenCalled();
  });
  it('checks local origin and peer on the development server', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    for (const name of [
      'VERCEL',
      'VERCEL_ENV',
      'VERCEL_TARGET_ENV',
      'VERCEL_URL',
    ])
      vi.stubEnv(name, undefined);
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3004');
    const headers = { host: 'localhost:3004', origin: 'http://localhost:3004' };
    expect(
      (
        await POST(
          request(undefined, { ...headers, 'x-forwarded-for': '192.0.2.1' })
        )
      ).status
    ).toBe(403);
    expect((await POST(request(undefined, headers))).status).toBe(200);
    expect(client).toHaveBeenCalledWith('development');
  });
  it('checks login before reading the body or opening a connection', async () => {
    const input = request();
    identity.mockResolvedValue({ status: 401 });
    expect((await POST(input)).status).toBe(401);
    expect(input.bodyUsed).toBe(false);
    expect(client).not.toHaveBeenCalled();
  });
  it('rejects role injection, malformed or oversized inputs and public grants', async () => {
    for (const input of [
      request({ action: 'list', stage: 'development' }),
      request({ action: 'create_space', name: 'x', ownerId: id }),
      request({
        action: 'add_member',
        spaceId: id,
        userId: id,
        actions: ['publish_public'],
      }),
      request({
        action: 'set_grants',
        spaceId: id,
        membershipId: id,
        expected: [],
        actions: ['read', 'read'],
      }),
      request({
        action: 'set_grants',
        spaceId: id,
        membershipId: id,
        actions: [],
      }),
      request({ action: 'list' }, { 'content-type': 'text/plain' }),
      request(
        { action: 'list', secret: 'ü'.repeat(9000) },
        { 'content-length': '8' }
      ),
    ]) {
      expect((await POST(input)).status).toBe(400);
    }
    expect(client).not.toHaveBeenCalled();
  });
  it('keeps queries and identity out of failures', async () => {
    for (const [cause, status] of [
      [new KnowledgeError('not_found'), 404],
      [new KnowledgeError('conflict'), 409],
      [new Error('secret query', { cause: { code: '23505' } }), 409],
      [new Error('secret query', { cause: { code: '42501' } }), 404],
      [new Error('private@example.invalid'), 503],
    ] as const) {
      run.mockRejectedValueOnce(cause);
      const response = await POST(request());
      expect(response.status).toBe(status);
      expect(await response.text()).not.toMatch(/secret|private|23505|42501/);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
    }
  });
});
