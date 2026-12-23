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
  slug: 'updated',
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
    .mockResolvedValueOnce({ rows: [['category']] })
    .mockResolvedValueOnce({
      rows: [
        ['module', 'vault', 'Coding Vault', '', true, timestamp, timestamp],
      ],
    })
    .mockResolvedValueOnce({ rows: [['entry', 'updated']] })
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

it('derives a fresh draft from the source blocks without copying its stored MDX', async () => {
  query
    .mockResolvedValueOnce({
      rows: [['source', 'Title', 'title', '', editorContent, 'category']],
    })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [] });
  mockCreateQueries();
  await duplicateVaultEntry({ ...identity, id: 'source' });
  expect(query.mock.calls[0]?.[0]).not.toContain('serializedContent');
  expectDerivedContent('insert into');
});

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
      .mockResolvedValueOnce({ rows: [['entry', 'author', 'creator', null]] })
      .mockResolvedValueOnce({ rows: [['category']] })
      .mockResolvedValueOnce({ rows: [['entry', 'updated']] })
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
