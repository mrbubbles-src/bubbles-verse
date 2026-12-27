// @vitest-environment node

import { ProjectError } from '@/lib/website-projects/store';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST as order } from '@/app/api/website/order/route';
import { POST as upload } from '@/app/api/website/projects/image/route';
import { GET, POST } from '@/app/api/website/projects/route';
import { POST as editSection } from '@/app/api/website/sections/route';

const { authorize, change, section, read, uploadCover, reorder } = vi.hoisted(
  () => ({
    authorize: vi.fn(),
    reorder: vi.fn(),
    change: vi.fn(),
    section: vi.fn(),
    read: vi.fn(),
    uploadCover: vi.fn(),
  })
);
vi.mock('@/lib/auth/session', () => ({ checkDashboardAccess: authorize }));
vi.mock('@/lib/website-projects/store', async () => ({
  changeProject: change,
  publishedWebsite: read,
  ProjectError: (await import('@/lib/website-projects/database')).ProjectError,
}));
vi.mock('@/lib/website-order/store', () => ({ publishOrder: reorder }));
vi.mock('@/lib/website-sections/store', () => ({ changeSection: section }));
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
function post(
  body: unknown,
  extra: Record<string, string> = {},
  origin = dev,
  path = 'projects'
) {
  return new Request(origin + '/api/website/' + path, {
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

describe('owner editing of career entries and mascots', () => {
  const request = (body: unknown, headers?: Record<string, string>) =>
    post(body, headers, dev, 'sections');
  const create = {
    section: 'mascots',
    action: 'create',
    draft: {
      kind: 'mascot',
      name: 'Dotty',
      order: 2,
      copy: { de: { line: '', story: '' }, en: { line: '', story: '' } },
    },
  };
  const publish = {
    action: 'publish',
    section: 'career',
    id: 'dci',
    revision: 2,
  };
  it('checks origin, stage, active session and the owner role before writing', async () => {
    expect(
      (await editSection(request(create, { origin: website }))).status
    ).toBe(403);
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect((await editSection(request(publish))).status).toBe(403);
    expect(authorize).not.toHaveBeenCalled();
    setup();
    authorize.mockResolvedValueOnce({ status: 401 });
    expect((await editSection(request(publish))).status).toBe(401);
    authorize.mockResolvedValueOnce({
      status: 200,
      session: { accessEntry: { dashboardAccess: true, userRole: 'editor' } },
    });
    expect((await editSection(request(create))).status).toBe(403);
    expect(section).not.toHaveBeenCalled();
  });
  it('rejects pasted revisions, stage overrides, wrong content types and invalid payloads', async () => {
    for (const body of [
      { ...create, section: 'career' },
      { ...publish, section: 'projects' },
      { ...create, stage: 'production' },
      { ...publish, revision: 0 },
      { ...publish, draft: create.draft },
      { ...publish, action: 'drop' },
      { ...create, action: 'save' },
      { ...create, draft: { ...create.draft, name: 'a'.repeat(196609) } },
    ])
      expect((await editSection(request(body))).status).toBe(400);
    expect(
      (await editSection(request(create, { 'content-type': 'text/plain' })))
        .status
    ).toBe(400);
    expect(
      (await editSection(request(create, { 'content-length': '196609' })))
        .status
    ).toBe(400);
    expect(section).not.toHaveBeenCalled();
    const record = {
      draft: create.draft,
      id: 'dotty',
      revision: 1,
      publishedRevision: null,
    };
    section.mockResolvedValueOnce(record);
    const res = await editSection(request(create));
    expect(await res.json()).toEqual({ record });
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(section).toHaveBeenCalledWith('development', owner, create);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('updates both languages after a successful publish or withdrawal and keeps the revision if refresh fails', async () => {
    section.mockRejectedValueOnce(new ProjectError('Stand veraltet', 409));
    expect((await editSection(request(publish))).status).toBe(409);
    section.mockRejectedValueOnce(new Error('private database details'));
    const failed = await editSection(request(publish));
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toContain('database');
    expect(fetcher).not.toHaveBeenCalled();
    const record = { id: 'dci', revision: 3, publishedRevision: 3 };
    section.mockResolvedValueOnce(record);
    fetcher.mockRejectedValueOnce(new Error('offline'));
    expect(await (await editSection(request(publish))).json()).toEqual({
      record,
      refreshPending: true,
    });
    const hidden = { id: 'dci', revision: 4, publishedRevision: null };
    section.mockResolvedValueOnce(hidden);
    expect(
      await (
        await editSection(
          request({ ...publish, action: 'withdraw', revision: 3 })
        )
      ).json()
    ).toEqual({ record: hidden, refreshPending: false });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('reserves the separate upload folder for mascot artwork', async () => {
    const asset = (target: string) =>
      post({}, {}, dev, 'projects/image?target=' + target);
    expect((await upload(asset('production'))).status).toBe(400);
    expect(uploadCover).not.toHaveBeenCalled();
    expect((await upload(asset('mascots'))).status).toBe(502);
    const req = asset('mascots');
    uploadCover.mockResolvedValueOnce({
      url: image.replace('/projects/', '/mascots/'),
      width: 64,
      height: 64,
    });
    expect((await upload(req)).status).toBe(200);
    expect(uploadCover).toHaveBeenLastCalledWith(
      req,
      'bubbles-verse/development/website/mascots'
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
    read.mockResolvedValue({
      projects: [{ title: 'Published' }],
      career: [],
      mascots: [],
    });
    const res = await GET(get('en'));
    expect(await res.json()).toEqual({
      language: 'en',
      stage: 'development',
      projects: [{ title: 'Published' }],
      career: [],
      mascots: [],
    });
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(read).toHaveBeenCalledWith('development', 'en');
    expect(authorize).not.toHaveBeenCalled();
  });
});

describe('publication order', () => {
  const body = {
    section: 'career',
    entries: [
      { id: 'a', revision: 2 },
      { id: 'b', revision: 3 },
    ],
  };
  const send = (data: unknown = body, headers: Record<string, string> = {}) =>
    order(post(data, headers, dev, 'order'));

  it('requires same-origin owner access before accepting a bounded, strict order', async () => {
    expect((await send(body, { origin: 'https://example.test' })).status).toBe(
      403
    );
    expect((await send({ ...body, stage: 'production' })).status).toBe(400);
    expect((await send(body, { 'content-length': '200000' })).status).toBe(400);
    authorize.mockResolvedValue({
      status: 200,
      session: { accessEntry: { userRole: 'editor', dashboardAccess: true } },
    });
    expect((await send()).status).toBe(403);
    expect(reorder).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('refreshes once per changed list and distinguishes a delayed refresh from an uncommitted edit', async () => {
    reorder
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new ProjectError('Veraltet', 409));
    expect(await (await send()).json()).toEqual({
      changes: [],
      refreshPending: false,
    });
    expect((await send()).status).toBe(409);
    expect(fetcher).not.toHaveBeenCalled();
    reorder.mockResolvedValueOnce([{ id: 'b' }]);
    fetcher.mockRejectedValueOnce(new Error('unreachable'));
    const res = await send();
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(await res.json()).toEqual({
      changes: [{ id: 'b' }],
      refreshPending: true,
    });
    expect(reorder).toHaveBeenLastCalledWith('development', owner, body);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
