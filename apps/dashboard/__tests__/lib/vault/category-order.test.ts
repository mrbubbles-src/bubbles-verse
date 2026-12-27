import type { RemoteCallback } from 'drizzle-orm/pg-proxy';

import { DASHBOARD_CACHE_TAGS } from '@/lib/cache/tags';

import { updateTag } from 'next/cache';

import { beforeEach, expect, it, vi } from 'vitest';

import { saveCategoryOrderAction } from '@/app/[lang]/(dashboard)/vault/categories/actions';
import { revalidateDashboardPath } from '@/i18n/destination';

const { query, manager } = vi.hoisted(() => ({
  query: vi.fn<RemoteCallback>(),
  manager: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  requireDashboardManagerSession: manager,
}));
vi.mock('@/i18n/destination', () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock('@bubbles/database-access/environment', () => ({
  applicationStage: () => 'development',
}));
vi.mock('@/drizzle/db', async () => {
  const { drizzle } = await import('drizzle-orm/pg-proxy');
  const db = drizzle(query);
  return {
    db: { transaction: <T>(run: (tx: typeof db) => Promise<T>) => run(db) },
  };
});

const updatedAt = '2026-04-19T13:15:00.000Z';
const a = { id: 'a', sortOrder: 1, updatedAt };
const b = { id: 'b', sortOrder: 2, updatedAt };
const roots = { parentId: null, entries: [b, a] };
const children = {
  parentId: 'a',
  entries: [
    { ...b, id: 'd' },
    { ...a, id: 'c' },
  ],
};

beforeEach(() => {
  vi.resetAllMocks();
  query.mockImplementation(async (sql) => ({
    rows: sql.startsWith('select')
      ? [
          ['a', null, 1, updatedAt],
          ['b', null, 2, updatedAt],
          ['c', 'a', 1, updatedAt],
          ['d', 'a', 2, updatedAt],
        ]
      : [],
  }));
});

it('checks the existing manager permission before opening a transaction', async () => {
  manager.mockRejectedValueOnce(new Error('no access'));
  await expect(saveCategoryOrderAction([roots])).rejects.toThrow('no access');
  expect(query).not.toHaveBeenCalled();
  expect(updateTag).not.toHaveBeenCalled();
});

it('rejects duplicate groups, duplicate items and incomplete input before reading categories', async () => {
  for (const payload of [
    [],
    [roots, roots],
    [roots, { parentId: 'a', entries: [a, b] }],
    [{ ...roots, entries: [a] }],
  ]) {
    expect(await saveCategoryOrderAction(payload)).toBe('invalid');
  }
  expect(query).not.toHaveBeenCalled();
  expect(updateTag).not.toHaveBeenCalled();
});

it('rejects the entire change when membership, a parent, an edit or a position changed', async () => {
  for (const payload of [
    [roots],
    [roots, { ...children, parentId: 'b' }],
    [{ ...roots, entries: [b, { ...a, updatedAt: 'older' }] }, children],
    [{ ...roots, entries: [b, { ...a, sortOrder: 12 }] }, children],
  ]) {
    expect(await saveCategoryOrderAction(payload)).toBe('stale');
  }
  expect(query.mock.calls.some(([sql]) => sql.startsWith('update'))).toBe(
    false
  );
  expect(updateTag).not.toHaveBeenCalled();
  expect(revalidateDashboardPath).not.toHaveBeenCalled();
});

it('locks the snapshot, writes only one-based sibling positions and refreshes the dependent views', async () => {
  expect(await saveCategoryOrderAction([roots, children])).toBe('saved');
  const statements = query.mock.calls.filter(
    ([sql]) => !sql.startsWith('set local')
  );
  expect(statements).toHaveLength(3);
  expect(statements[0]?.[0]).toBe(
    'lock table "coding_vault_dev"."vault_categories" in share row exclusive mode'
  );
  expect(statements[1]?.[0]).toMatch(/order by .*"id" asc for update$/);
  const [sql, params] = statements[2]!;
  expect(sql).toMatch(
    /^update "coding_vault_dev"\."vault_categories" set "sortOrder" = case .* end where/
  );
  expect(params.slice(0, 8)).toEqual(['b', 1, 'a', 2, 'd', 1, 'c', 2]);
  for (const key of [
    'vaultCategories',
    'vaultEntries',
    'vaultOverview',
    'home',
  ] as const) {
    expect(updateTag).toHaveBeenCalledWith(DASHBOARD_CACHE_TAGS[key]);
  }
  expect(revalidateDashboardPath).toHaveBeenCalledExactlyOnceWith(
    '/vault/categories'
  );
});

const source = { parentId: 'a', entries: [] };
const destination = {
  parentId: 'b',
  entries: [{ ...a, id: 'c', sourceParentId: 'a' }],
};
const transfer = [source, destination];

it('requires a complete source, a different destination, and an existing top-level parent', async () => {
  for (const payload of [
    [destination],
    [source, { ...destination, parentId: null }],
    [source, { ...destination, parentId: 'a' }],
    [
      source,
      { ...destination, entries: [{ ...a, id: 'c', sourceParentId: 'x' }] },
    ],
  ])
    expect(await saveCategoryOrderAction(payload)).toBe('invalid');
  expect(query).not.toHaveBeenCalled();
  query.mockImplementation(async (statement) => ({
    rows: statement.startsWith('select')
      ? [
          ['a', null],
          ['b', 'other'],
        ]
      : [],
  }));
  expect(await saveCategoryOrderAction(transfer)).toBe('stale');
  expect(query.mock.calls.some(([sql]) => sql.startsWith('update'))).toBe(
    false
  );
  expect(updateTag).not.toHaveBeenCalled();
});

it('moves the parent and updates affected post paths together, refreshing only after success', async () => {
  query.mockImplementation(async (statement) => ({
    rows: statement.startsWith('select')
      ? statement.includes('for update')
        ? [['c', 'a', 1, updatedAt]]
        : [
            ['a', null],
            ['b', null],
          ]
      : [],
  }));
  expect(await saveCategoryOrderAction(transfer)).toBe('saved');
  const changes = query.mock.calls.filter(([statement]) =>
    /^(update|with paths)/.test(statement.trim())
  );
  expect(changes).toHaveLength(2);
  expect(changes[0]?.[0]).toContain('set "parentId" = case');
  expect(changes[0]?.[1]).toEqual(['c', 'b', 'c']);
  expect(changes[1]?.[0]).toContain(
    'update "coding_vault_dev"."content_items" as item set slug'
  );
  expect(changes[1]?.[1]).toEqual(['c', 'c']);
  expect(updateTag).toHaveBeenCalledWith(DASHBOARD_CACHE_TAGS.vaultEntries);
});
