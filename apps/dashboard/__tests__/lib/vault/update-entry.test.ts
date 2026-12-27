import type { RemoteCallback } from 'drizzle-orm/pg-proxy';

import {
  createVaultEntry,
  duplicateVaultEntry,
  parseCreateVaultEntryRequest,
  parseUpdateVaultEntryRequest,
  updateVaultEntry,
} from '@/lib/vault/entries';

import { beforeEach, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn<RemoteCallback>());

vi.mock('@bubbles/database-access/environment', () => ({
  applicationStage: () => 'development',
}));
vi.mock('@/drizzle/db', async () => {
  const { drizzle } = await import('drizzle-orm/pg-proxy');
  const client = drizzle(query);
  const tx = {
    select: client.select.bind(client),
    insert: client.insert.bind(client),
    update: client.update.bind(client),
    delete: client.delete.bind(client),
    execute: vi.fn(),
  };
  return {
    db: {
      transaction: <T>(run: (scope: typeof tx) => Promise<T>) => run(tx),
    },
  };
});

vi.mock('@/lib/profile/profile', () => ({
  ensureDashboardProfile: async () => ({ id: 'editor-profile' }),
}));

const timestamp = '2026-04-19T13:15:00.000Z';
const identity = {
  user: {
    id: 'user',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: timestamp,
  },
  accessEntry: {
    githubUsername: 'editor',
    email: 'editor@example.test',
    note: null,
    userRole: 'editor',
    dashboardAccess: true,
    createdAt: timestamp,
  },
};
const editorContent = {
  blocks: [
    { id: 'intro', type: 'paragraph', data: { text: 'Aus den Blöcken' } },
  ],
};
const expectedMdx = '<div data-block-id="intro">\n\nAus den Blöcken\n\n</div>';
const request = {
  title: 'Updated',
  slug: 'basics/html/updated',
  description: '',
  tags: [],
  status: 'unpublished',
  primaryCategoryId: 'category',
  editorContent,
  serializedContent: 'Eine andere Fassung',
};

beforeEach(() => query.mockReset());

function mockCreateQueries() {
  query
    .mockResolvedValueOnce({ rows: [['html', 'basics-id', 'basics', null]] })
    .mockResolvedValueOnce({
      rows: [
        ['module', 'vault', 'Coding Vault', '', true, timestamp, timestamp],
      ],
    })
    .mockResolvedValueOnce({ rows: [['entry', 'basics/html/updated']] })
    .mockResolvedValue({ rows: [] });
}

function expectDerivedContent(write: 'insert into' | 'update') {
  const operation = query.mock.calls.find(([sql]) =>
    sql.startsWith(`${write} "coding_vault_dev"."content_items"`)
  );
  expect(operation?.[1]).toContain(expectedMdx);
  expect(operation?.[1]).not.toContain(request.serializedContent);
}

it('creates an entry from structured blocks when the client supplies different MDX', async () => {
  const parsed = parseCreateVaultEntryRequest(request);
  if (!parsed.success) throw parsed.error;
  mockCreateQueries();
  await createVaultEntry({ ...identity, payload: parsed.data });
  expectDerivedContent('insert into');
});

it.each(['basics/html/title', 'title', 'old/path/title'])(
  'copies %s into a fresh draft under its current category, keeping the original untouched',
  async (slug) => {
    query
      .mockResolvedValueOnce({
        rows: [
          [
            'source',
            'Title',
            slug,
            '',
            editorContent,
            'category',
            'html',
            'basics',
          ],
        ],
      })
      .mockResolvedValueOnce({ rows: [['taken']] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    mockCreateQueries();
    await duplicateVaultEntry({ ...identity, id: 'source' });
    expect(query.mock.calls[0]?.[0]).not.toContain('serializedContent');
    const probes = query.mock.calls.filter(
      ([, params]) => params.includes('vault_entry') && params.includes('vault')
    );
    expect(probes.map(([, params]) => params[2])).toEqual([
      'basics/html/title-kopie',
      'basics/html/title-kopie-2',
    ]);
    const insert = query.mock.calls.find(([sql]) =>
      sql.startsWith('insert into "coding_vault_dev"."content_items"')
    );
    expect(insert?.[1]).toEqual(
      expect.arrayContaining([
        'basics/html/title-kopie-2',
        'Title (Kopie 2)',
        'draft',
      ])
    );
    expect(query.mock.calls.some(([sql]) => sql.startsWith('update '))).toBe(
      false
    );
    expectDerivedContent('insert into');
  }
);

it('stops duplicating when a stored block has an unsupported shape', async () => {
  const malformed = { blocks: [{ type: 'header', data: { level: 2 } }] };
  query.mockResolvedValueOnce({
    rows: [['source', 'Title', 'title', '', malformed, 'category']],
  });
  await expect(
    duplicateVaultEntry({ ...identity, id: 'source' })
  ).rejects.toThrow('Editor-Inhalt');
  expect(query).toHaveBeenCalledTimes(1);
});

it('writes the edit time to both the list row and the Vault row', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(timestamp));
  try {
    query
      .mockResolvedValueOnce({
        rows: [
          ['entry', 'author', 'creator', null, 'basics/html/title', 'category'],
        ],
      })
      .mockResolvedValueOnce({ rows: [['html', 'basics-id', 'basics', null]] })
      .mockResolvedValueOnce({ rows: [['entry', 'basics/html/updated']] })
      .mockResolvedValue({ rows: [] });

    const parsed = parseUpdateVaultEntryRequest(request);
    if (!parsed.success) throw parsed.error;
    await updateVaultEntry({ ...identity, id: 'entry', payload: parsed.data });
    expectDerivedContent('update');

    for (const table of ['content_items', 'vault_entries']) {
      const update = query.mock.calls.find(([sql]) =>
        sql.startsWith(`update "coding_vault_dev"."${table}" set`)
      );
      expect(update).toBeDefined();
      const [sql, params] = update!;
      const position = sql.match(/"updatedAt" = \$(\d+)/)?.[1];
      expect(position).toBeDefined();
      expect(params[Number(position) - 1]).toBe(timestamp);
    }
  } finally {
    vi.useRealTimers();
  }
});

it.each([
  ['wrong group', 'changed/html/updated'],
  ['extra segment', 'basics/html/path/updated'],
  ['missing category', 'updated'],
  ['missing leaf', 'basics/html/'],
  ['dot segment', 'basics/html/..'],
])('rejects a changed category path before writing (%s)', async (_, slug) => {
  const parsed = parseCreateVaultEntryRequest({ ...request, slug });
  if (!parsed.success) throw parsed.error;
  mockCreateQueries();
  await expect(
    createVaultEntry({ ...identity, payload: parsed.data })
  ).rejects.toThrow('Slug');
  expect(query).toHaveBeenCalledTimes(1);
});

it('requires a child for a new post even through the API', async () => {
  const parsed = parseCreateVaultEntryRequest({
    ...request,
    slug: 'basics/title',
  });
  if (!parsed.success) throw parsed.error;
  query.mockResolvedValueOnce({ rows: [['basics', null, null, null]] });
  await expect(
    createVaultEntry({ ...identity, payload: parsed.data })
  ).rejects.toThrow('Unterkategorie');
  expect(query).toHaveBeenCalledTimes(1);
});

it('keeps the existing legacy URL when only the content changes', async () => {
  const parsed = parseUpdateVaultEntryRequest({ ...request, slug: 'legacy' });
  if (!parsed.success) throw parsed.error;
  query
    .mockResolvedValueOnce({
      rows: [['entry', 'author', 'creator', null, 'legacy', 'category']],
    })
    .mockResolvedValueOnce({ rows: [['basics', null, null, null]] })
    .mockResolvedValueOnce({ rows: [['entry', 'legacy']] })
    .mockResolvedValue({ rows: [] });
  await updateVaultEntry({ ...identity, id: 'entry', payload: parsed.data });
  expectDerivedContent('update');
  expect(query.mock.calls[2]?.[1]).toContain('legacy');
});
