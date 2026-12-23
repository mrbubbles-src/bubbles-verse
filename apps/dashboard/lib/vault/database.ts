import 'server-only';

import type { VaultTables } from '@/drizzle/db/editorial';

import { applicationStage } from '@bubbles/database-access/environment';
import { sql } from 'drizzle-orm';

import { db } from '@/drizzle/db';
import { vaultTables } from '@/drizzle/db/editorial';

export type VaultTransaction = Parameters<
  Parameters<typeof db.transaction>[0]
>[0];

export function requireVaultStage() {
  const stage = applicationStage(process.env);
  if (!stage)
    throw new Error('Für diese Umgebung ist kein Coding Vault freigegeben.');
  return stage;
}

/**
 * Called only behind the Dashboard's existing session and permission checks.
 * Never take a schema or a role from a link, a form field or an HTTP header.
 * SET LOCAL also restores the original connection role on exceptions.
 */
export async function withVault<T>(
  work: (tx: VaultTransaction, tables: VaultTables) => Promise<T>
): Promise<T> {
  const stage = requireVaultStage();
  return db.transaction(async (tx) => {
    await tx.execute(
      stage === 'development'
        ? sql`set local role bv_vault_dev_writer`
        : sql`set local role bv_vault_prod_writer`
    );
    return work(tx, vaultTables[stage]);
  });
}
