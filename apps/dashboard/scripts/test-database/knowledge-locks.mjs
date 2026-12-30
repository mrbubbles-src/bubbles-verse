import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

import { sql } from 'drizzle-orm';

import { withKnowledge } from '../../lib/vault/knowledge/database';

/** Confirm a second client is actually blocked by this transaction before committing. */
export async function waitingOperation({ db, owner }, mode, change, operation) {
  let result;
  await withKnowledge(owner, mode, async (context) => {
    const [{ pid }] = await context.tx.execute(
      sql`select pg_backend_pid() as pid`
    );
    await change(context);
    result = operation().then(
      (data) => ({ data }),
      (error) => ({ error })
    );
    const deadline = Date.now() + 3500;
    while (Date.now() < deadline) {
      const [row] = await db`select exists(select from pg_stat_activity
        where ${pid}::int=any(pg_blocking_pids(pid))) as blocked`;
      if (row.blocked) return;
      await delay(10);
    }
    assert.fail('Expected a blocked second client');
  });
  const finished = await result;
  if (finished.error) throw finished.error;
  return finished.data;
}

export function removeDirectAccess(context, credentialId, operation) {
  return waitingOperation(
    context,
    'contribute',
    async ({ tx, schema }) => {
      const [row] = await tx.execute(
        sql`select ${schema}.knowledge_set_release(${credentialId},${context.spaceId},false) as ok`
      );
      assert(row.ok);
    },
    operation
  );
}

export function removeMemberGrants(context, operation) {
  return waitingOperation(
    context,
    'manage',
    async ({ tx, tables }) => {
      await tx.execute(
        sql`select 1 from ${tables.spaces} where id=${context.spaceId} for update`
      );
      await tx.execute(
        sql`delete from ${tables.grants} where "membershipId"=${context.membershipId} and action='suggest'`
      );
    },
    operation
  );
}
