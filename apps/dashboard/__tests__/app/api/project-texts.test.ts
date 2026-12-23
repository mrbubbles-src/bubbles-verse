// @vitest-environment node

import { measureUsage } from '@bubbles/ai/usage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/project-texts/route';

const { authorize, generate, local, saveUsage, readLocalApiKey } = vi.hoisted(
  () => ({
    readLocalApiKey: vi.fn(),
    authorize: vi.fn(),
    generate: vi.fn(),
    saveUsage: vi.fn(),
    local: {
      beginConnection: vi.fn(),
      disconnect: vi.fn(),
      getLocalModels: vi.fn(),
      connectionStatus: vi.fn(),
    },
  })
);
vi.mock('@/lib/ai-usage/store', () => ({ saveProjectUsage: saveUsage }));
vi.mock('@/lib/auth/session', () => ({ checkDashboardAccess: authorize }));
vi.mock('@/lib/project-texts/generate', () => ({
  generateProjectTexts: generate,
}));
vi.mock('@/lib/project-texts/local/connection', () => local);
vi.mock('@/lib/project-texts/local/api-key', () => ({ readLocalApiKey }));

const translate = vi.hoisted(() => vi.fn());
vi.mock('@/lib/project-texts/translate', () => ({ translateCopy: translate }));
const ownerId = 'ccba5bfb-cceb-4367-a17a-59eccca6b1f1';
const profileId = '4a62aea0-0d62-45ff-9102-15b403218f58';
const dev = 'http://dashboard.mrbubbles.test:3004';
const prod = 'https://dashboard.example.org';
const draft = {
  action: 'suggest',
  source: 'api',
  title: 'It Counts',
  notes: 'Ich gehe eine Runde.',
  model: 'little',
};
const pair = {
  de: {
    featuredDescription: 'Ich gehe eine Runde.',
    shortDescription: 'Das zählt!',
  },
  en: {
    featuredDescription: 'I go for a walk.',
    shortDescription: 'It counts!',
  },
};

function setup(role = 'owner', id = ownerId) {
  const session = {
    accessEntry: { userRole: role, dashboardAccess: true },
    user: {
      id,
      identities: [
        { provider: 'github', identity_data: { user_name: 'sample-owner' } },
      ],
      user_metadata: { user_name: 'sample-owner' },
    },
  };
  authorize.mockResolvedValue({ status: 200, session });
  return session;
}

function request(body: unknown, headers: Record<string, string> = {}) {
  const origin = process.env.NEXT_PUBLIC_APP_URL!;
  return POST(
    new Request(origin + '/api/project-texts', {
      method: 'POST',
      headers: {
        host: new URL(origin).host,
        origin,
        'content-type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  );
}

function development() {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('NEXT_PUBLIC_APP_URL', dev);
  vi.stubEnv('VERCEL_ENV', undefined);
  vi.stubEnv('VERCEL', undefined);
  vi.stubEnv('DASHBOARD_AI_OWNER_ID', undefined);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('DASHBOARD_LOCAL_OPENAI_MODELS', undefined);
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('NEXT_PUBLIC_APP_URL', prod);
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('VERCEL_TARGET_ENV', undefined);
  vi.stubEnv('VERCEL_URL', undefined);
  vi.stubEnv('DASHBOARD_AI_OWNER_ID', ownerId);
  vi.stubEnv('GITHUB_OWNER_ALLOWLIST', 'sample-owner');
  vi.stubEnv('DASHBOARD_OPENAI_MODELS', 'little, big, little, not allowed');
  vi.stubEnv('DASHBOARD_OPENAI_API_KEY', 'only-an-example');
  setup();
  generate.mockImplementation(async (ctx) => ({
    variants: [pair],
    usage: measureUsage(ctx, 'success'),
  }));
  saveUsage.mockImplementation(async (_session, _headers, usage) => ({
    ...usage,
    saved: true,
  }));
});

afterEach(() => vi.unstubAllEnvs());

describe('private project texts on Vercel', () => {
  const translation = {
    action: 'translate',
    source: 'api',
    model: 'little',
    content: { from: 'de', topic: 'mascot', fields: { line: 'Das zählt.' } },
  } as const;
  it('only accepts translations from the verified owner with valid source fields', async () => {
    setup('editor');
    expect((await request(translation)).status).toBe(403);
    setup('owner', profileId);
    expect((await request(translation)).status).toBe(403);
    setup();
    expect(
      (await request({ ...translation, source: 'chatgpt', profileId })).status
    ).toBe(403);
    for (const fields of [
      {},
      { line: ' ' },
      { line: 'x'.repeat(101) },
      { title: 'Other object' },
      { url: 'irrelevant' },
      { line: '{mascot}' },
    ]) {
      expect(
        (
          await request({
            ...translation,
            content: { ...translation.content, fields },
          })
        ).status
      ).toBe(400);
    }
    expect(translate).not.toHaveBeenCalled();
    expect(saveUsage).not.toHaveBeenCalled();
    const usage = measureUsage(translation, 'success');
    translate.mockResolvedValueOnce({ result: { line: 'It counts.' }, usage });
    const result = await request(translation);
    expect(await result.json()).toMatchObject({
      kind: 'translation',
      fields: { line: 'It counts.' },
      usage: { saved: true },
    });
    expect(translate).toHaveBeenCalledExactlyOnceWith(
      translation,
      'only-an-example',
      expect.any(AbortSignal)
    );
    expect(saveUsage).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.anything(),
      usage,
      'translate-mascot'
    );
    expect(generate).not.toHaveBeenCalled();
  });
  it('keeps failure receipts on the right task and never falls back to another source', async () => {
    translate.mockRejectedValueOnce(new Error('private data'));
    const res = await request(translation);
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({
      error: 'request',
      usage: { outcome: 'failed', saved: true },
    });
    expect(saveUsage).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ outcome: 'failed' }),
      'translate-mascot'
    );
    expect(generate).not.toHaveBeenCalled();
    expect(local.getLocalModels).not.toHaveBeenCalled();
  });
  it('validates the thinking level against each configured API model', async () => {
    vi.stubEnv('DASHBOARD_OPENAI_MODELS', 'gpt-6.3-astra,gpt-6-luna');
    const req = { ...draft, model: 'gpt-6.3-astra', effort: 'low' };
    expect((await request({ ...req, effort: 'none' })).status).toBe(400);
    expect(generate).not.toHaveBeenCalled();
    expect((await request(req)).status).toBe(200);
    expect(generate).toHaveBeenCalledExactlyOnceWith(
      req,
      'only-an-example',
      expect.any(AbortSignal)
    );
  });

  it('only uses the separate project key for the pinned owner', async () => {
    const options = await request({ action: 'status', source: 'api' });
    expect(await options.json()).toEqual({
      kind: 'ready',
      models: [
        { id: 'little', label: 'little' },
        { id: 'big', label: 'big' },
      ],
    });
    expect(generate).not.toHaveBeenCalled();
    const response = await request(draft);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await response.json()).toEqual({
      kind: 'suggestions',
      usage: {
        ...measureUsage({ source: 'api', model: 'little' }, 'success'),
        saved: true,
      },
      variants: [pair],
    });
    expect(generate).toHaveBeenCalledExactlyOnceWith(
      draft,
      'only-an-example',
      expect.any(AbortSignal)
    );
    expect(saveUsage).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        user: expect.objectContaining({ id: ownerId }),
      }),
      expect.any(Headers),
      measureUsage({ source: 'api', model: 'little' }, 'success')
    );
    expect(local.getLocalModels).not.toHaveBeenCalled();
  });

  it('returns a receipt with rejected output, never accepts client metrics', async () => {
    const usage = measureUsage(
      { source: 'api', model: 'gpt-6-luna' },
      'rejected'
    );
    expect((await request({ ...draft, usage })).status).toBe(400);
    expect(saveUsage).not.toHaveBeenCalled();
    generate.mockResolvedValueOnce({ variants: [], usage });
    const result = await request(draft);
    expect(result.status).toBe(422);
    expect(await result.json()).toEqual({
      kind: 'error',
      error: 'result',
      usage: { ...usage, saved: true },
    });
    expect(saveUsage).toHaveBeenCalledTimes(1);
  });

  it.each(['owner', 'editor', 'guest_author'])(
    'denies a different user even with role %s',
    async (role) => {
      setup(role, '4a20fe44-c03e-4495-92f8-249416356824');
      expect((await request(draft)).status).toBe(403);
      expect(generate).not.toHaveBeenCalled();
    }
  );

  it('denies a revoked or expired owner, including a role change after opening the editor', async () => {
    setup('editor');
    expect((await request(draft)).status).toBe(403);
    setup().accessEntry.dashboardAccess = false;
    expect((await request(draft)).status).toBe(403);
    authorize.mockResolvedValue({ status: 401, session: null });
    expect((await request(draft)).status).toBe(401);
    expect(generate).not.toHaveBeenCalled();
  });

  it.each([
    'DASHBOARD_AI_OWNER_ID',
    'DASHBOARD_OPENAI_API_KEY',
    'DASHBOARD_OPENAI_MODELS',
    'VERCEL_ENV',
  ])('stays off without %s', async (key) => {
    vi.stubEnv(key, undefined);
    expect((await request(draft)).status).toBe(403);
    expect(generate).not.toHaveBeenCalled();
  });

  it.each(['preview', 'development', 'staging'])(
    'blocks both sources on %s',
    async (stage) => {
      vi.stubEnv('VERCEL_ENV', stage);
      expect((await request(draft)).status).toBe(403);
      expect(
        (await request({ source: 'chatgpt', action: 'connect' })).status
      ).toBe(403);
      expect(generate).not.toHaveBeenCalled();
      expect(local.beginConnection).not.toHaveBeenCalled();
    }
  );

  it('does not trust stale ChatGPT UI, injected provider data or forged models', async () => {
    for (const action of ['connect', 'disconnect', 'status', 'suggest']) {
      expect(
        (
          await request({
            ...(action === 'suggest' ? { ...draft, profileId } : {}),
            action,
            source: 'chatgpt',
          })
        ).status
      ).toBe(403);
    }
    for (const attempt of [
      { action: 'connect', source: 'api' },
      { action: 'disconnect', source: 'api' },
      { ...draft, model: 'other' },
      { ...draft, effort: 'low' },
      { ...draft, effort: 'unsupported' },
      { ...draft, notes: ' ' },
      { ...draft, notes: 'x'.repeat(1201) },
      { ...draft, ownerId },
      { ...draft, profileId },
      { ...draft, apiKey: 'irrelevant' },
      { ...draft, tools: ['search'] },
    ]) {
      expect((await request(attempt)).ok).toBe(false);
    }
    expect(generate).not.toHaveBeenCalled();
    expect(local.beginConnection).not.toHaveBeenCalled();
    expect(local.getLocalModels).not.toHaveBeenCalled();
  });

  it('rejects cross-site and non-JSON submissions before accessing a session', async () => {
    const invalidHeaders: Record<string, string>[] = [
      { origin: 'https://other.example.org' },
      { host: 'example.org' },
      { 'x-forwarded-host': 'example.org' },
      { 'content-type': 'text/plain' },
    ];
    for (const headers of invalidHeaders) {
      expect((await request(draft, headers)).status).toBe(403);
    }
    expect(authorize).not.toHaveBeenCalled();
  });

  it('does not retry, reveal credentials, or change providers after a failure', async () => {
    generate.mockRejectedValue({ status: 429, message: 'only-an-example' });
    const res = await request(draft);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({
      kind: 'error',
      error: 'limit',
      usage: {
        ...measureUsage({ source: 'api', model: 'little' }, 'failed'),
        saved: true,
      },
    });
    expect(saveUsage).toHaveBeenCalledTimes(1);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(local.getLocalModels).not.toHaveBeenCalled();
  });
});

describe('development only', () => {
  beforeEach(development);

  it('uses the selected root key only when the local owner explicitly requests the API', async () => {
    vi.stubEnv('DASHBOARD_LOCAL_OPENAI_MODELS', 'gpt-6-luna,gpt-6.2-sol');
    readLocalApiKey.mockResolvedValue('test-local-only');
    const req = { ...draft, model: 'gpt-6-luna', effort: 'low' };
    const status = await request({ action: 'status', source: 'api' });
    expect(
      (await status.json()).models.map((m: { id: string }) => m.id)
    ).toEqual(['gpt-6-luna', 'gpt-6.2-sol']);
    expect(generate).not.toHaveBeenCalled();
    expect((await request({ ...req, model: 'gpt-6.3-astra' })).status).toBe(
      400
    );
    expect((await request({ ...req, profileId })).status).toBe(400);
    expect((await request(req)).status).toBe(200);
    expect(generate).toHaveBeenCalledExactlyOnceWith(
      req,
      'test-local-only',
      expect.any(AbortSignal)
    );
    expect(local.getLocalModels).not.toHaveBeenCalled();
  });

  it('never sends a local API request through the deployment key, a plan or another account', async () => {
    vi.stubEnv('DASHBOARD_LOCAL_OPENAI_MODELS', 'little');
    setup('editor');
    expect((await request(draft)).status).toBe(403);
    expect(readLocalApiKey).not.toHaveBeenCalled();
    setup();
    expect((await request(draft)).status).toBe(409);
    expect(generate).not.toHaveBeenCalled();
    readLocalApiKey.mockResolvedValue('test-local-only');
    generate.mockRejectedValueOnce({ status: 429 });
    expect((await request(draft)).status).toBe(429);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(local.getLocalModels).not.toHaveBeenCalled();
    expect(local.beginConnection).not.toHaveBeenCalled();
  });

  it('rechecks supported levels with the connected account before sending', async () => {
    const req = { ...draft, source: 'chatgpt', profileId, effort: 'high' };
    local.getLocalModels.mockResolvedValue({
      models: [{ id: 'little', label: 'Little', efforts: ['low'] }],
      accessToken: 'test-session',
    });
    expect((await request(req)).status).toBe(400);
    expect(generate).not.toHaveBeenCalled();
    expect((await request({ ...req, effort: 'low' })).status).toBe(200);
    expect(generate).toHaveBeenCalledExactlyOnceWith(
      { ...req, effort: 'low' },
      'test-session',
      expect.any(AbortSignal)
    );
  });

  it('uses only the local account and never falls back to the configured project key', async () => {
    const req = { ...draft, source: 'chatgpt', profileId };
    expect((await request({ ...draft, source: 'chatgpt' })).status).toBe(400);
    local.getLocalModels.mockResolvedValueOnce(null).mockResolvedValueOnce({
      models: [{ id: 'little', label: 'Little' }],
      accessToken: 'test-session',
    });
    expect((await request(draft)).status).toBe(403);
    expect((await request(req)).status).toBe(409);
    expect(generate).not.toHaveBeenCalled();
    const res = await request(req);
    expect(await res.json()).toEqual({
      kind: 'suggestions',
      variants: [pair],
      usage: {
        ...measureUsage({ source: 'chatgpt', model: 'little' }, 'success'),
        saved: true,
      },
    });
    expect(generate).toHaveBeenCalledExactlyOnceWith(
      req,
      'test-session',
      expect.any(AbortSignal)
    );
  });

  it('only allows the verified local owner to connect and disconnect', async () => {
    local.beginConnection.mockResolvedValue('https://auth.openai.com/example');
    local.disconnect.mockResolvedValue({
      kind: 'disconnected',
      profiles: [],
      revocationPending: true,
    });
    expect(
      (await request({ source: 'chatgpt', action: 'connect' })).status
    ).toBe(200);
    const res = await request({ source: 'chatgpt', action: 'disconnect' });
    expect(await res.json()).toEqual({
      kind: 'disconnected',
      profiles: [],
      revocationPending: true,
    });
    expect(local.beginConnection).toHaveBeenCalledWith(ownerId, undefined);
    expect(local.disconnect).toHaveBeenCalledWith(ownerId, undefined);
    expect(generate).not.toHaveBeenCalled();
  });

  it('rejects mutable profile data and ambiguous local owner names', async () => {
    setup().user.identities = [];
    const data = { action: 'connect', source: 'chatgpt' };
    expect((await request(data)).status).toBe(403);
    setup();
    vi.stubEnv('GITHUB_OWNER_ALLOWLIST', 'other,sample-owner');
    expect((await request(data)).status).toBe(403);
    expect(local.beginConnection).not.toHaveBeenCalled();
  });

  it.each(['VERCEL', 'VERCEL_ENV', 'VERCEL_TARGET_ENV', 'VERCEL_URL'])(
    'rejects a development flag on hosted runtimes with %s',
    async (name) => {
      vi.stubEnv(name, 'configured');
      expect(
        (await request({ action: 'connect', source: 'chatgpt' })).status
      ).toBe(403);
      expect(local.beginConnection).not.toHaveBeenCalled();
    }
  );

  it('denies a non-local host or peer and rejects an unlisted model', async () => {
    const data = { action: 'connect', source: 'chatgpt' };
    expect(
      (await request(data, { 'x-forwarded-for': '192.0.2.1' })).status
    ).toBe(403);
    local.getLocalModels.mockResolvedValue({
      models: [],
      accessToken: 'test-session',
    });
    expect(
      (await request({ ...draft, source: 'chatgpt', profileId })).status
    ).toBe(400);
    expect(local.getLocalModels).toHaveBeenCalledWith(ownerId, profileId);
    vi.stubEnv('NEXT_PUBLIC_APP_URL', prod);
    expect((await request(data)).status).toBe(403);
    expect(local.beginConnection).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
  });
});
