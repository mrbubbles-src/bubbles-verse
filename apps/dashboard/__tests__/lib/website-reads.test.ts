import type { DashboardSession } from '@/lib/auth/session';
import type { SQL } from 'drizzle-orm';

import { listProjects, publishedWebsite } from '@/lib/website-projects/store';

import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, expect, it, vi } from 'vitest';

const transaction = vi.hoisted(() => vi.fn());
vi.mock('@/drizzle/db', () => ({ db: { transaction } }));

const owner = {
  user: { id: 'editor' },
  accessEntry: { userRole: 'owner', dashboardAccess: true },
} as DashboardSession;
const execute = vi.fn<(query: SQL) => Promise<unknown[]>>();
function pendingRead() {
  let resolve!: (rows: unknown[]) => void;
  let reject!: (cause: Error) => void;
  const promise = new Promise<unknown[]>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function statements() {
  return execute.mock.calls.map(([query]) =>
    new PgDialect().sqlToQuery(query).sql.trim()
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  transaction.mockImplementation((run: (tx: unknown) => unknown) =>
    run({ execute })
  );
});

it('queues the project list and mascot options together after the owner check and role change', async () => {
  const reads = pendingRead();
  execute
    .mockResolvedValueOnce([{}])
    .mockResolvedValueOnce([])
    .mockReturnValue(reads.promise);
  const listing = listProjects('development', owner);
  await new Promise<void>((resolve) => setImmediate(resolve));
  expect(execute).toHaveBeenCalledTimes(4);
  const [binding, role, ...queries] = statements();
  expect([binding, role]).toEqual([
    expect.stringContaining('private.dashboard_github_bindings'),
    'set local role bv_site_dev_writer',
  ]);
  expect(queries).toContainEqual(
    expect.stringContaining('from website_dev.projects')
  );
  expect(queries).toContainEqual(
    expect.stringContaining('from website_dev.mascots')
  );
  reads.resolve([]);
  await expect(listing).resolves.toEqual({ records: [], mascots: [] });
  expect(transaction).toHaveBeenCalledTimes(1);
});

it('does not queue any data reads if the binding is gone', async () => {
  execute.mockResolvedValue([]);
  await expect(listProjects('development', owner)).rejects.toMatchObject({
    status: 403,
  });
  expect(execute).toHaveBeenCalledTimes(1);
});

it('queues the whole feed within one read-only snapshot and rejects failed reads', async () => {
  const reads = pendingRead();
  execute
    .mockResolvedValueOnce([])
    .mockReturnValueOnce(reads.promise)
    .mockResolvedValue([]);
  const feed = publishedWebsite('production', 'en');
  await new Promise<void>((resolve) => setImmediate(resolve));
  expect(execute).toHaveBeenCalledTimes(5);
  expect(transaction).toHaveBeenCalledTimes(1);
  expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
    isolationLevel: 'repeatable read',
    accessMode: 'read only',
  });
  const [role, ...queries] = statements();
  expect(role).toBe('set local role bv_site_prod_reader');
  for (const name of ['projects', 'career', 'mascots', 'texts']) {
    expect(queries).toContainEqual(
      expect.stringContaining(
        'from website_prod.' + name + ' where published is not null'
      )
    );
  }
  reads.reject(new Error('read failed'));
  await expect(feed).rejects.toThrow('read failed');
});

it('does not load public data after a failed role change', async () => {
  execute.mockRejectedValueOnce(new Error('reader unavailable'));
  await expect(publishedWebsite('development', 'de')).rejects.toThrow(
    'reader unavailable'
  );
  expect(execute).toHaveBeenCalledTimes(1);
});
