import type { RemoteCallback } from 'drizzle-orm/pg-proxy';

import { updateVaultEntry } from '@/lib/vault/entries';

import { expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn<RemoteCallback>());

vi.mock('@/drizzle/db', async () => {
  const { drizzle } = await import('drizzle-orm/pg-proxy');
  const client = drizzle(query);
  return {
    db: {
      select: client.select.bind(client),
      transaction: <T>(run: (tx: typeof client) => Promise<T>) => run(client),
    },
  };
});

vi.mock('@/lib/profile/profile', () => ({
  ensureDashboardProfile: async () => ({ id: 'editor-profile' }),
}));

it('writes the edit time to both the list row and the Vault row', async () => {
  const timestamp = '2026-04-19T13:15:00.000Z';
  vi.useFakeTimers();
  vi.setSystemTime(new Date(timestamp));
  try {
    query
      .mockResolvedValueOnce({ rows: [['entry', 'author', 'creator', null]] })
      .mockResolvedValueOnce({ rows: [['category']] })
      .mockResolvedValueOnce({ rows: [['entry', 'updated']] })
      .mockResolvedValue({ rows: [] });

    await updateVaultEntry({
      id: 'entry',
      payload: {
        title: 'Updated',
        slug: 'updated',
        description: '',
        tags: [],
        status: 'unpublished',
        editorContent: { blocks: [] },
        serializedContent: 'Updated',
        primaryCategoryId: 'category',
      },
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
    });

    for (const table of ['content_items', 'vault_entries']) {
      const update = query.mock.calls.find(([sql]) =>
        sql.startsWith(`update "${table}" set`)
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
