import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';

const flags = {
  isAuthFallbackEnabled: false,
  isDatabaseFallbackEnabled: false,
};
const where = mock();
const values = mock();
const compare = mock();
const issueSession = mock();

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
mock.module('../lib/auth', () => ({ createJWT: issueSession }));
const { POST: login } = await import('../app/api/auth/login/route');
const { POST: register } = await import('../app/api/auth/register/route');

/** Build a local fixture. No real account, database or JWT service is used. */
function request(data) {
  return new Request('https://vault.example.test/api/auth/test', {
    method: 'POST',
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
