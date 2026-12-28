import process from 'node:process';

import { afterEach, beforeEach, expect, mock, test } from 'bun:test';

const environment = [
  'NODE_ENV',
  'VERCEL',
  'VERCEL_ENV',
  'VERCEL_TARGET_ENV',
  'VERCEL_URL',
  'VAULT_CONTENT_ENABLED',
  'NEXT_PUBLIC_VAULT_CATEGORY_ICONS_ENABLED',
  'NEXT_PUBLIC_BUBBLES_DEV_PORTS',
  'PORT',
  'DATABASE_URL',
];
const original = new Map(environment.map((name) => [name, process.env[name]]));
const request = new Headers();
const query = mock();
const begin = mock();
const connect = mock();
mock.module('server-only', () => ({}));
mock.module('next/headers', () => ({ headers: async () => request }));
mock.module('@bubbles/database-access/postgres', () => ({
  getCachedBubblesPostgresClient: connect,
}));
const { publishedCategories, publishedArticle } =
  await import('../lib/published-vault');

function sql(parts, ...values) {
  if (typeof parts === 'string') return { identifier: parts };
  return query(parts.join('?').replace(/\s+/gu, ' ').trim(), ...values);
}
beforeEach(() => {
  for (const name of environment) delete process.env[name];
  process.env.VAULT_CONTENT_ENABLED = '1';
  process.env.NODE_ENV = 'development';
  process.env.DATABASE_URL = 'postgresql://test.invalid/db';
  request.set('host', 'vault.mrbubbles.test:3001');
  request.delete('x-forwarded-for');
  connect.mockReset().mockReturnValue({ begin });
  begin.mockReset().mockImplementation((_mode, run) => run(sql));
  query.mockReset().mockResolvedValue([]);
});
afterEach(() => {
  for (const [name, value] of original) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

test('unsupported deployments, disabled reads and remote development hosts never open a connection', async () => {
  process.env.VAULT_CONTENT_ENABLED = '0';
  expect(await publishedCategories()).toEqual([]);
  process.env.VAULT_CONTENT_ENABLED = '1';
  request.set('host', 'vault.example');
  expect(await publishedArticle('entry')).toBeNull();
  request.set('host', 'localhost:3001');
  request.set('x-forwarded-for', '192.0.2.1');
  expect(await publishedCategories()).toEqual([]);
  request.delete('x-forwarded-for');
  process.env.NODE_ENV = 'production';
  expect(await publishedCategories()).toEqual([]);
  process.env.VERCEL = '1';
  process.env.VERCEL_ENV = 'preview';
  expect(await publishedArticle('entry')).toBeNull();
  expect(connect).not.toHaveBeenCalled();
});

test('the alternate Vault port must match both the development server and the local switcher', async () => {
  request.set('host', 'vault.mrbubbles.test:3101');
  process.env.PORT = '3101';
  await publishedCategories();
  process.env.NEXT_PUBLIC_BUBBLES_DEV_PORTS =
    'teacherbuddy=3102&the-coding-vault=3101';
  process.env.PORT = '3102';
  await publishedCategories();
  process.env.PORT = '3101';
  request.set('host', 'vault.example:3101');
  await publishedCategories();
  request.set('host', 'vault.mrbubbles.test:3101');
  request.set('x-forwarded-for', '192.0.2.1');
  await publishedCategories();
  request.set('x-forwarded-for', '127.0.0.1');
  process.env.VERCEL = '1';
  await publishedCategories();
  expect(connect).not.toHaveBeenCalled();

  delete process.env.VERCEL;
  await publishedCategories();
  expect(begin).toHaveBeenCalledTimes(1);
  expect(query.mock.calls[0][0]).toBe('set local role bv_vault_dev_reader');
});

test('the development navigation groups published rows without exposing raw metadata', async () => {
  const category = { id: 'a', name: 'A', slug: 'a', sortOrder: 1 };
  query.mockResolvedValueOnce([]).mockResolvedValueOnce([
    {
      ...category,
      entryId: 'one',
      title: 'One',
      entrySlug: 'a/one',
      extra: 'private',
    },
    { ...category, entryId: 'two', title: 'Two', entrySlug: 'a/two' },
  ]);
  const result = await publishedCategories();
  expect(begin.mock.calls[0][0]).toBe('read only');
  expect(query.mock.calls[0][0]).toBe('set local role bv_vault_dev_reader');
  expect(query.mock.calls[1][0]).toContain("c.status='published'");
  expect(query.mock.calls[1].slice(1)).toEqual(
    Array(3).fill({ identifier: 'coding_vault_dev' })
  );
  expect(result).toHaveLength(1);
  expect(result[0].vaultEntries.map((row) => row.slug)).toEqual([
    'a/one',
    'a/two',
  ]);
  expect(JSON.stringify(result)).not.toContain('private');
});

test('production binds the full nested slug separately and returns display fields only', async () => {
  Object.assign(process.env, {
    NODE_ENV: 'production',
    VERCEL: '1',
    VERCEL_ENV: 'production',
  });
  query.mockResolvedValueOnce([]).mockResolvedValueOnce([
    {
      title: 'One',
      description: 'Intro',
      serializedContent: '# Hi',
      createdAt: '2026-01-01',
      updatedAt: '2026-02-01',
      displayName: 'Example',
      avatarUrl: null,
      email: 'private',
      editorContent: 'private',
    },
  ]);
  const article = await publishedArticle('a/b/c');
  expect(query.mock.calls[0][0]).toBe('set local role bv_vault_prod_reader');
  const [statement, ...values] = query.mock.calls[1];
  expect(statement).toContain("c.status='published'");
  expect(statement).not.toContain('a/b/c');
  expect(values).toEqual([
    { identifier: 'coding_vault_prod' },
    { identifier: 'coding_vault_prod' },
    'a/b/c',
  ]);
  expect(article.serializedContent).toBe('# Hi');
  expect(JSON.stringify(article)).not.toContain('private');
  expect(await publishedArticle('draft')).toBeNull();
});

test('a failed role change never runs a second query or retries with the legacy database', async () => {
  query.mockRejectedValueOnce(new Error('unavailable'));
  await expect(publishedCategories()).rejects.toThrow('unavailable');
  expect(query).toHaveBeenCalledTimes(1);
  expect(begin).toHaveBeenCalledTimes(1);
});

test('reads exact parent headers in the same scope as published articles and never carries an old header over', async () => {
  const { librarySections } = await import('../lib/library');
  process.env.NEXT_PUBLIC_VAULT_CATEGORY_ICONS_ENABLED = '1';
  query.mockResolvedValueOnce([]).mockResolvedValueOnce([
    {
      id: 'a',
      parentId: 'parent',
      name: 'Node.js',
      slug: 'node',
      sortOrder: 1,
      heading: 'APIs & Runtime',
      headingSlug: 'api',
      headingIcon: 'terminal',
      entryId: 'one',
      title: 'A',
      entrySlug: 'api/node/a',
    },
  ]);
  const sections = librarySections(await publishedCategories());
  expect(sections).toHaveLength(1);
  expect(sections[0]).toMatchObject({
    name: 'APIs & Runtime',
    icon: 'terminal',
  });
  expect(sections[0].groups[0].name).toBe('Node.js');
  const [statement, ...values] = query.mock.calls[1];
  expect(statement).toContain("c.status='published'");
  expect(statement).toContain('published_category_headers');
  expect(values).toEqual(Array(4).fill({ identifier: 'coding_vault_dev' }));
  expect(librarySections(await publishedCategories())).toEqual([]);
});

test('the optional public header includes the exact parent name and icon, never an icon for a child', async () => {
  process.env.NEXT_PUBLIC_VAULT_CATEGORY_ICONS_ENABLED = '1';
  query.mockResolvedValueOnce([]).mockResolvedValueOnce([
    {
      id: 'react',
      parentId: 'ui',
      name: 'React',
      slug: 'react',
      sortOrder: 1,
      heading: 'UI & Frontend',
      headingIcon: 'github',
      headingSlug: 'ui',
      entryId: 'i',
      title: 'Keys',
      entrySlug: 'ui/react/keys',
    },
  ]);
  const categories = await publishedCategories();
  expect(query.mock.calls[1][0]).toContain('.published_category_headers');
  expect(query.mock.calls[1][0]).toContain("c.status='published'");
  expect(query.mock.calls[1].slice(1)).toEqual(
    Array(4).fill({ identifier: 'coding_vault_dev' })
  );
  expect(categories[0].iconKey).toBeUndefined();
  expect(categories[0].parent).toEqual({
    name: 'UI & Frontend',
    icon: 'github',
  });
  expect(categories[0].vaultEntries).toHaveLength(1);
  expect(await publishedCategories()).toEqual([]);
});

test('limits concurrent connections and propagates a stalled pool instead of an empty publication', async () => {
  begin.mockRejectedValueOnce(
    Object.assign(new Error('pool unavailable'), { code: 'QUEUE_TIMEOUT' })
  );
  await expect(publishedCategories()).rejects.toThrow('pool unavailable');
  expect(connect.mock.calls[0][0].options).toMatchObject({
    max: 2,
    max_pipeline: 1,
    queue_timeout: 3,
    connect_timeout: 2,
    query_timeout: 2,
    cancel_timeout: 1,
  });
  expect(query).not.toHaveBeenCalled();
  expect(await publishedCategories()).toEqual([]);
});
