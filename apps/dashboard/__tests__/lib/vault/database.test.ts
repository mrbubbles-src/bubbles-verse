import { withVault } from '@/lib/vault/database';

import { type SQL } from 'drizzle-orm';
import { getTableConfig, PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, expect, it, vi } from 'vitest';

const { execute, transaction, stage } = vi.hoisted(() => ({
  execute: vi.fn(),
  transaction: vi.fn(),
  stage: vi.fn(),
}));
vi.mock('@/drizzle/db', () => ({ db: { transaction } }));
vi.mock('@bubbles/database-access/environment', () => ({
  applicationStage: stage,
}));

beforeEach(() => {
  vi.resetAllMocks();
  transaction.mockImplementation((run: (tx: unknown) => unknown) =>
    run({ execute })
  );
});

it.each([
  ['development', 'dev'],
  ['production', 'prod'],
])(
  'pairs the %s tables with a transaction-local role',
  async (environment, suffix) => {
    stage.mockReturnValue(environment);
    const names = await withVault(async (_tx, tables) => {
      expect(execute).toHaveBeenCalledTimes(1);
      const statement = execute.mock.calls[0]?.[0] as SQL;
      expect(new PgDialect().sqlToQuery(statement).sql).toBe(
        'set local role bv_vault_' + suffix + '_writer'
      );
      return Object.values(tables).map((t) => getTableConfig(t).schema);
    });
    expect(names).toEqual(Array(4).fill('coding_vault_' + suffix));
    expect(transaction).toHaveBeenCalledTimes(1);
  }
);
it('does not open a connection for an unsupported stage', async () => {
  stage.mockReturnValue(null);
  const operation = vi.fn();
  await expect(withVault(operation)).rejects.toThrow('Umgebung');
  expect(transaction).not.toHaveBeenCalled();
  expect(operation).not.toHaveBeenCalled();
});
it('never runs an unscoped query after a failed role change', async () => {
  stage.mockReturnValue('development');
  execute.mockRejectedValueOnce(new Error('role unavailable'));
  const operation = vi.fn();
  await expect(withVault(operation)).rejects.toThrow('role unavailable');
  expect(operation).not.toHaveBeenCalled();
});
