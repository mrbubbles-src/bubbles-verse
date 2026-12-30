import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';

import * as cloudinary from '@bubbles/cloudinary/upload';
import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';

const flags = {
  logFallback: mock(),
  isAuthFallbackEnabled: false,
  isDatabaseFallbackEnabled: false,
};
const where = mock();
const visibleEntry = mock();
const values = mock();
const insertResult = mock();
const compare = mock();
const issueSession = mock();
const currentUser = mock();

mock.module('../lib/runtime-fallbacks', () => flags);
mock.module('../drizzle/db', () => ({
  db: {
    query: { vaultEntries: { findFirst: visibleEntry } },
    select: () => ({ from: () => ({ where }) }),
    insert: () => ({ values }),
  },
}));
mock.module('bcryptjs', () => ({
  default: { compare, hash: async () => 'test-hash' },
}));
mock.module('../lib/auth', () => ({
  createJWT: issueSession,
  getCurrentUser: currentUser,
}));
const { POST: saveEntry } = await import('../app/api/vault/save-entry/route');
const { POST: upload } = await import('../app/api/vault/image-upload/route');
const { POST: login } = await import('../app/api/auth/login/route');
const { POST: register } = await import('../app/api/auth/register/route');

/** Build a local fixture. No real account, database or JWT service is used. */
function request(data) {
  return new Request('https://vault.example.test/api/auth/test', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });
}
const credentials = { username: 'reader', password: 'test-password' };
const user = {
  id: 'fixture',
  username: 'reader',
  password: 'hash',
  role: 'GUEST',
};
beforeEach(() => {
  currentUser.mockReset().mockResolvedValue({ user });
  where.mockReset().mockResolvedValue([user]);
  visibleEntry.mockReset().mockResolvedValue({ id: 'public' });
  compare.mockReset().mockResolvedValue(true);
  issueSession.mockReset().mockResolvedValue('test-session');
  insertResult.mockReset().mockResolvedValue([{ id: 'new-draft' }]);
  values.mockReset().mockReturnValue({
    onConflictDoNothing: () => ({ returning: insertResult }),
  });
});
afterEach(() => mock.restore());

test('a successful login redirects with GET, issues a protected cookie and logs no details', async () => {
  const output = spyOn(console, 'log').mockImplementation(() => {});
  const response = await login(request(credentials));
  expect(response.status).toBe(303);
  expect(response.headers.get('location')).toBe(
    'https://vault.example.test/admin/dashboard'
  );
  expect(response.cookies.get('token')).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    value: 'test-session',
  });
  expect(await response.text()).toBe('');
  expect(output).not.toHaveBeenCalled();
});

test('rejects invalid credentials without a cookie or diagnostic detail', async () => {
  const output = spyOn(console, 'log').mockImplementation(() => {});
  compare.mockResolvedValue(false);
  const invalid = await login(request(credentials));
  expect(invalid.status).toBe(401);
  expect(invalid.headers.has('set-cookie')).toBe(false);
  expect(issueSession).not.toHaveBeenCalled();
  where.mockRejectedValue(new Error('private database detail'));
  const failure = await login(request(credentials));
  expect(await failure.json()).toEqual({ msg: 'Login fehlgeschlagen!' });
  expect(output).not.toHaveBeenCalled();
});

test('ignores client-supplied privileges and leaves the default GUEST role to the database', async () => {
  where.mockResolvedValue([]);
  const data = {
    ...credentials,
    email: 'reader@example.test',
    role: 'SUPERADMIN',
  };
  const created = await register(request(data));
  expect(created.status).toBe(201);
  expect(values).toHaveBeenCalledWith({
    username: 'reader',
    email: data.email,
    password: 'test-hash',
  });
  values.mockRejectedValue(new Error('private database detail'));
  expect(await (await register(request(data))).json()).toEqual({
    msg: 'Registrierung fehlgeschlagen.',
  });
});

test('missing fields cannot reach the database or login action', async () => {
  expect((await register(request({}))).status).toBe(400);
  expect((await login(request({}))).status).toBe(400);
  expect(where).not.toHaveBeenCalled();
  expect(values).not.toHaveBeenCalled();
});

test('the cookie module is a read-only server helper', () => {
  const source = readFileSync(
    new URL('../lib/cookies.ts', import.meta.url),
    'utf8'
  );
  expect(source).not.toMatch(/['"]use server['"]|\.set\(|createCookie/);
});

test('shared browser utilities do not import the server session or cookie helpers', () => {
  for (const file of ['lib/utils.ts', 'components/ui/user-logout.tsx']) {
    const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    expect(source).not.toMatch(
      /from ['"](?:next\/headers|(?:\.\/|@\/lib\/)(?:auth|cookies))['"]/
    );
  }
});

const content = {
  blocks: [{ id: 'one', type: 'paragraph', data: { text: 'Hello' } }],
};
const draft = {
  title: 'Test',
  slug: 'test',
  categoryId: 'docs',
  description: 'About',
  content: JSON.stringify(content),
  order: '1',
};

test('saves only supported draft fields for the signed-in author', async () => {
  const result = await saveEntry(
    request({ ...draft, authorId: 'other', published: true })
  );
  expect(result.status).toBe(200);
  expect(values).toHaveBeenCalledTimes(1);
  expect(values).toHaveBeenCalledWith({
    ...draft,
    authorId: user.id,
    content,
    order: 1,
  });
});

test('a guest slug collision saves a separate draft with the same response', async () => {
  const first = await saveEntry(request(draft));
  insertResult.mockResolvedValueOnce([]);
  const duplicate = await saveEntry(
    request({ ...draft, authorId: 'other', published: true })
  );
  expect(duplicate.status).toBe(first.status);
  expect(await duplicate.text()).toBe(await first.text());
  expect(values).toHaveBeenCalledTimes(3);
  expect(values.mock.calls[2][0]).toEqual({
    ...draft,
    slug: expect.stringMatching(/^test-[a-f0-9-]{36}$/),
    content,
    authorId: user.id,
    order: 1,
  });
});

test('a guest slug collision only reports success if the second insert succeeds', async () => {
  insertResult.mockResolvedValueOnce([]);
  values
    .mockReturnValueOnce({
      onConflictDoNothing: () => ({ returning: insertResult }),
    })
    .mockRejectedValueOnce(new Error('private database detail'));
  const failed = await saveEntry(request(draft));
  expect(failed.status).toBe(500);
  expect(await failed.text()).not.toContain('private database detail');
  expect(values).toHaveBeenCalledTimes(2);
});

test('rejects a missing session before any storage access', async () => {
  currentUser.mockResolvedValue({ error: 'no-token' });
  expect((await saveEntry(request(draft))).status).toBe(401);
  expect(values).not.toHaveBeenCalled();
});

test('rejects stale authors and guest submissions to hidden or missing categories', async () => {
  where
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ role: 'MODERATOR' }]);
  expect((await saveEntry(request(draft))).status).toBe(403);
  expect((await saveEntry(request(draft))).status).toBe(403);
  expect(visibleEntry).not.toHaveBeenCalled();
  visibleEntry.mockResolvedValue(undefined);
  expect((await saveEntry(request(draft))).status).toBe(403);
  expect(values).not.toHaveBeenCalled();
});

test('disables writing when authentication is unavailable', async () => {
  mock.module('../lib/runtime-fallbacks', () => ({
    ...flags,
    isAuthFallbackEnabled: true,
  }));
  try {
    expect((await saveEntry(request(draft))).status).toBe(503);
    expect(currentUser).not.toHaveBeenCalled();
    expect(values).not.toHaveBeenCalled();
  } finally {
    mock.module('../lib/runtime-fallbacks', () => flags);
  }
});

const moderator = { ...user, role: 'MODERATOR' };
const origin = 'https://vault.example.test';
function imageRequest() {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWMwTpsJAAICATMDms/iAAAAAElFTkSuQmCC',
    'base64'
  );
  const body = new FormData();
  body.set('image', new File([png], 'private-name.png', { type: 'image/png' }));
  return new Request(origin + '/api/vault/image-upload', {
    method: 'POST',
    headers: { origin },
    body,
  });
}

test('rejects uploads in reader and fallback modes before session or body access', async () => {
  for (const disabled of [
    'isDatabaseFallbackEnabled',
    'isAuthFallbackEnabled',
  ]) {
    mock.module('../lib/runtime-fallbacks', () => ({
      ...flags,
      [disabled]: true,
    }));
    try {
      const req = imageRequest();
      expect((await upload(req)).status).toBe(503);
      expect(req.bodyUsed).toBe(false);
    } finally {
      mock.module('../lib/runtime-fallbacks', () => flags);
    }
  }
  expect(currentUser).not.toHaveBeenCalled();
  expect(where).not.toHaveBeenCalled();
});

test('denies cross-origin, anonymous, self-registered and demoted uploaders', async () => {
  const req = imageRequest();
  req.headers.delete('origin');
  expect((await upload(req)).status).toBe(403);
  req.headers.set('origin', 'https://other.example.test');
  expect((await upload(req)).status).toBe(403);
  req.headers.set('origin', origin);
  req.headers.set('sec-fetch-site', 'cross-site');
  expect((await upload(req)).status).toBe(403);
  expect(currentUser).not.toHaveBeenCalled();
  req.headers.delete('sec-fetch-site');
  currentUser.mockResolvedValueOnce({ error: 'no-token' });
  expect((await upload(req)).status).toBe(401);
  expect((await upload(req)).status).toBe(403);
  expect(where).not.toHaveBeenCalled();
  currentUser.mockResolvedValue({ user: moderator });
  expect((await upload(req)).status).toBe(403);
  where.mockResolvedValueOnce([]);
  expect((await upload(req)).status).toBe(403);
  where.mockRejectedValueOnce(new Error('private database details'));
  const failed = await upload(req);
  expect(failed.status).toBe(503);
  expect(await failed.text()).not.toContain('database details');
  expect(req.bodyUsed).toBe(false);
});

test('normalizes a legacy image and limits its destination and response fields', async () => {
  currentUser.mockResolvedValue({ user: moderator });
  where.mockResolvedValue([moderator]);
  const send = spyOn(cloudinary, 'uploadImage').mockImplementation(
    async (file, options) => ({
      original_filename: 'cover',
      secure_url: 'https://example.test/cover.webp',
      width: 1,
      height: 1,
      public_id: options.folder + '/' + options.publicId,
      internal: 'not for the client',
    })
  );
  const oversized = imageRequest();
  oversized.headers.set('content-length', '6000000');
  expect((await upload(oversized)).status).toBe(413);
  expect(oversized.bodyUsed).toBe(false);
  expect(send).not.toHaveBeenCalled();
  const saved = await upload(imageRequest());
  expect(saved.status).toBe(200);
  expect(saved.headers.get('cache-control')).toBe('private, no-store');
  expect(send).toHaveBeenCalledTimes(1);
  const [file, options] = send.mock.calls[0];
  expect(file.type).toBe('image/webp');
  expect(file.name).not.toContain('private-name');
  expect(options.folder).toBe('vault-uploads');
  expect(options.publicId).toMatch(/^[a-f0-9-]{36}$/);
  expect(await saved.json()).toEqual({
    success: 1,
    file: {
      original_filename: 'cover',
      display_name: 'cover',
      public_id: 'vault-uploads/' + options.publicId,
      width: 1,
      height: 1,
      url: 'https://example.test/cover.webp',
    },
  });
  send.mockRejectedValueOnce(new Error('private upload details'));
  const failure = await upload(imageRequest());
  expect(failure.status).toBe(502);
  expect(await failure.text()).not.toContain('private upload details');
});

test('requires a valid editor payload and positive integer order', async () => {
  for (const fields of [
    { order: true },
    { order: '1.2' },
    { order: 0 },
    { slug: ' ' },
    { content: '{' },
    { content: '{"blocks":[]}' },
    { content: '{"blocks":[{}]}' },
  ]) {
    expect((await saveEntry(request({ ...draft, ...fields }))).status).toBe(
      400
    );
  }
  expect(values).not.toHaveBeenCalled();
});

test('rejects cross-origin form submissions and keeps persistence errors private', async () => {
  const cross = request(draft);
  cross.headers.set('sec-fetch-site', 'cross-site');
  expect((await saveEntry(cross)).status).toBe(403);
  const form = request(draft);
  form.headers.set('content-type', 'text/plain');
  expect((await saveEntry(form)).status).toBe(415);
  expect(values).not.toHaveBeenCalled();
  insertResult.mockRejectedValue(new Error('private database details'));
  const failure = await saveEntry(request(draft));
  expect(values).toHaveBeenCalledTimes(1);
  expect(failure.status).toBe(500);
  expect(await failure.json()).toEqual({
    message: 'Der Eintrag konnte nicht gespeichert werden.',
  });
});

mock.module('../lib/db', () => ({
  getCategories: async () => [
    { name: 'Not started' },
    { name: 'Empty', vaultEntries: [] },
    {
      name: 'Work in progress',
      vaultEntries: [{ title: 'Hidden', published: false }],
    },
    {
      name: 'Docs',
      vaultEntries: [
        { title: 'Published', published: true },
        { title: 'Draft', published: false },
        { title: 'Unknown' },
        { title: 'Unexpected', published: 'draft' },
      ],
    },
  ],
}));

test('public navigation only sees explicitly published entries', async () => {
  const { getCachedCategories } = await import('../lib/cache');
  expect(await getCachedCategories()).toEqual([
    { name: 'Docs', vaultEntries: [{ title: 'Published', published: true }] },
  ]);
});
