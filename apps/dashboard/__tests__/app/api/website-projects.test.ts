// @vitest-environment node

import { ProjectError } from '@/lib/website-projects/store';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST as upload } from '@/app/api/website/projects/image/route';
import { GET, POST } from '@/app/api/website/projects/route';

const { authorize, change, read, uploadCover } = vi.hoisted(() => ({
  authorize: vi.fn(),
  change: vi.fn(),
  read: vi.fn(),
  uploadCover: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({ checkDashboardAccess: authorize }));
vi.mock('@/lib/website-projects/store', () => ({
  changeProject: change,
  publishedProjects: read,
  ProjectError: class extends Error {
    constructor(
      message: string,
      readonly status: number
    ) {
      super(message);
    }
  },
}));
vi.mock('@bubbles/cloudinary/images', () => ({
  uploadCover,
  ImageInputError: class extends Error {},
}));
const key = 'a'.repeat(48);
const dev = 'http://dashboard.mrbubbles.test:3004';
const website = 'http://website.mrbubbles.test:3000';
const production = 'https://dashboard.example.test';
const file = 'df231c33-9ef7-41be-ba67-b9c3a2696f6b.webp';
const folder = 'bubbles-verse/development/website/projects';
const image =
  'https://res.cloudinary.com/demo/image/upload/v10/' + folder + '/' + file;
const owner = { accessEntry: { dashboardAccess: true, userRole: 'owner' } };
const draft = {
  title: 'Test',
  order: 1,
  copy: {
    de: { shortDescription: '', featuredDescription: '' },
    en: { shortDescription: '', featuredDescription: '' },
  },
  alt: { de: '', en: '' },
};
const row = {
  id: 'a',
  draft,
  revision: 1,
  publishedRevision: null,
  publishedPin: null,
};
const fetcher = vi.fn();

function setup(origin = dev) {
  vi.stubEnv('NEXT_PUBLIC_APP_URL', origin);
  vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', 'demo');
  vi.stubEnv('NODE_ENV', origin === dev ? 'development' : 'production');
  vi.stubEnv('WEBSITE_PROJECTS_ENABLED', '1');
  vi.stubEnv('WEBSITE_SYNC_SECRET', key);
  vi.stubEnv(
    'WEBSITE_ORIGIN',
    origin === dev ? website : 'https://website.example.test'
  );
  vi.stubEnv('VERCEL', origin === dev ? '' : '1');
  vi.stubEnv('VERCEL_ENV', origin === dev ? '' : 'production');
  vi.stubEnv('VERCEL_TARGET_ENV', '');
  vi.stubEnv('VERCEL_URL', '');
}
function post(body: unknown, extra: Record<string, string> = {}, origin = dev) {
  return new Request(origin + '/api/website/projects', {
    method: 'POST',
    headers: {
      host: new URL(origin).host,
      origin,
      'content-type': 'application/json',
      ...extra,
    },
    body: JSON.stringify(body),
  });
}
function get(language = 'de', stage = 'development', token = key) {
  return new Request(dev + '/api/website/projects?lang=' + language, {
    headers: {
      host: new URL(dev).host,
      authorization: 'Bearer ' + token,
      'x-website-stage': stage,
    },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  setup();
  authorize.mockResolvedValue({ status: 200, session: owner });
  change.mockResolvedValue(row);
  uploadCover.mockResolvedValue({ url: image, width: 64, height: 64 });
  vi.stubGlobal(
    'fetch',
    fetcher.mockResolvedValue(new Response(null, { status: 204 }))
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('project owner routes', () => {
  it('blocks cross-origin, unknown peers, preview runtimes, signed-out sessions and non-owners before upload or edits', async () => {
    for (const headers of [
      { origin: 'https://example.test' },
      { 'x-forwarded-host': 'example.test' },
      { 'x-forwarded-for': '192.0.2.1' },
    ] as Record<string, string>[]) {
      expect((await upload(post({}, headers))).status).toBe(403);
      expect(
        (await POST(post({ action: 'create', draft }, headers))).status
      ).toBe(403);
    }
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect((await upload(post({}))).status).toBe(403);
    expect(authorize).not.toHaveBeenCalled();
    setup();
    for (const status of [401, 403]) {
      authorize.mockResolvedValue({ status });
      expect((await upload(post({}))).status).toBe(status);
      expect((await POST(post({ action: 'create', draft }))).status).toBe(
        status
      );
    }
    authorize.mockResolvedValue({
      status: 200,
      session: { accessEntry: { userRole: 'editor', dashboardAccess: true } },
    });
    expect((await POST(post({ action: 'create', draft }))).status).toBe(403);
    expect((await upload(post({}))).status).toBe(403);
    expect(uploadCover).not.toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
  });
  it('accepts incomplete drafts but rejects client-controlled environments, notes, live data and unknown actions', async () => {
    for (const body of [
      { action: 'create', draft, stage: 'production' },
      { action: 'create', draft: { ...draft, notes: 'do not store' } },
      { action: 'publish', id: 'a', revision: 1, draft },
      { action: 'delete', id: 'a' },
      { action: 'save', draft, id: 'a' },
    ])
      expect((await POST(post(body))).status).toBe(400);
    expect(change).not.toHaveBeenCalled();
    const res = await POST(post({ action: 'create', draft }));
    expect(await res.json()).toEqual({ record: row });
    expect(change).toHaveBeenCalledWith('development', owner, {
      action: 'create',
      draft,
    });
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('does not republish a stale revision or expose database errors', async () => {
    change.mockRejectedValueOnce(new ProjectError('Veraltet', 409));
    const action = { action: 'publish', id: row.id, revision: 1 };
    expect((await POST(post(action))).status).toBe(409);
    change.mockRejectedValueOnce(new Error('database connection details'));
    const res = await POST(post(action));
    expect(res.status).toBe(503);
    expect(await res.text()).not.toContain('database');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('returns the saved revision even when refresh fails, allowing a separate retry without a new edit', async () => {
    fetcher.mockRejectedValueOnce(new Error('offline'));
    const res = await POST(post({ action: 'publish', id: 'a', revision: 1 }));
    expect(await res.json()).toEqual({ record: row, refreshPending: true });
    const retry = await POST(post({ action: 'refresh' }));
    expect(await retry.json()).toEqual({ refreshed: true });
    expect(change).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenLastCalledWith(
      website + '/api/projects/revalidate',
      expect.objectContaining({
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + key,
          'x-website-stage': 'development',
        },
      })
    );
  });
  it('uses the server-selected Cloudinary folder and refuses a URL from a different stage', async () => {
    const request = post({});
    expect((await upload(request)).status).toBe(200);
    expect(uploadCover).toHaveBeenCalledWith(request, folder);
    setup(production);
    const other = post({}, {}, production);
    expect((await upload(other)).status).toBe(502);
    expect(uploadCover).toHaveBeenCalledWith(
      other,
      'bubbles-verse/production/website/projects'
    );
  });
});

describe('paired Website reader', () => {
  it('requires the matching stage, secret and language, returning only the requested projection', async () => {
    for (const request of [
      get('de', 'production'),
      get('de', 'development', 'wrong'),
    ])
      expect((await GET(request)).status).toBe(403);
    expect((await GET(get('fr'))).status).toBe(400);
    expect(read).not.toHaveBeenCalled();
    read.mockResolvedValue([{ title: 'Published' }]);
    const res = await GET(get('en'));
    expect(await res.json()).toEqual({
      language: 'en',
      stage: 'development',
      projects: [{ title: 'Published' }],
    });
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(read).toHaveBeenCalledWith('development', 'en');
    expect(authorize).not.toHaveBeenCalled();
  });
});
