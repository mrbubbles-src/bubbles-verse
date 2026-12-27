import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';

const flags = {
  logFallback: mock(),
  isAuthFallbackEnabled: false,
  isDatabaseFallbackEnabled: false,
};
const where = mock();
const values = mock();
const compare = mock();
const issueSession = mock();
const currentUser = mock();

mock.module('../lib/runtime-fallbacks', () => flags);
mock.module('../drizzle/db', () => ({
  db: {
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
  compare.mockReset().mockResolvedValue(true);
  issueSession.mockReset().mockResolvedValue('test-session');
  values.mockReset().mockResolvedValue(undefined);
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
  expect(values).toHaveBeenCalledWith({
    ...draft,
    authorId: user.id,
    content,
    order: 1,
  });
});

test('rejects a missing session before any storage access', async () => {
  currentUser.mockResolvedValue({ error: 'no-token' });
  expect((await saveEntry(request(draft))).status).toBe(401);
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
  values.mockRejectedValue(new Error('private database details'));
  const failure = await saveEntry(request(draft));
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
