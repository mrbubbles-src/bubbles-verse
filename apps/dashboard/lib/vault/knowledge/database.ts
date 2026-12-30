import 'server-only';

import type { KnowledgeTables } from '@/drizzle/db/knowledge';
import type { DashboardPrincipal } from '@/lib/auth/allowed-identities';
import type { ApplicationStage } from '@bubbles/database-access/environment';
import type { BubblesPostgresClient } from '@bubbles/database-access/postgres';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import { getCachedBubblesPostgresClient } from '@bubbles/database-access/postgres';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';

import { knowledgeTables } from '@/drizzle/db/knowledge';

export type KnowledgeSession = {
  stage: ApplicationStage;
  client: BubblesPostgresClient;
  principal: Pick<DashboardPrincipal, 'userId' | 'sessionId'>;
};

export class KnowledgeError extends Error {
  constructor(
    public readonly reason: 'not_found' | 'conflict' | 'invalid' | 'unavailable'
  ) {
    super(reason);
  }
}

export type KnowledgeTransaction = Parameters<
  Parameters<PostgresJsDatabase['transaction']>[0]
>[0];
export type KnowledgeContext = {
  tx: KnowledgeTransaction;
  tables: KnowledgeTables;
  schema: ReturnType<typeof sql.identifier>;
};

const stages = {
  development: {
    schema: 'coding_vault_dev',
    read: sql`set local role bv_vault_dev_knowledge_reader`,
    manage: sql`set local role bv_vault_dev_knowledge_manager`,
  },
  production: {
    schema: 'coding_vault_prod',
    read: sql`set local role bv_vault_prod_knowledge_reader`,
    manage: sql`set local role bv_vault_prod_knowledge_manager`,
  },
} as const;

export function knowledgeClient(stage: ApplicationStage) {
  const databaseUrl = process.env.VAULT_KNOWLEDGE_DATABASE_URL?.trim();
  if (!databaseUrl || !URL.parse(databaseUrl)?.username)
    throw new KnowledgeError('unavailable');
  return getCachedBubblesPostgresClient({
    appKey: 'vault-knowledge-' + stage,
    databaseUrl,
    options: {
      max: 2,
      max_pipeline: 1,
      connect_timeout: 3,
      queue_timeout: 4,
      query_timeout: 5,
      cancel_timeout: 1,
    },
  });
}

/** Reject administrative, inherited and cross-environment logins before any role switch. */
async function requireRestrictedLogin(
  tx: KnowledgeTransaction,
  stage: ApplicationStage
) {
  const prefix =
    stage === 'development'
      ? 'bv_vault_dev_knowledge_'
      : 'bv_vault_prod_knowledge_';
  const [login] = await tx.execute<{ limited: boolean }>(sql`
    select current_user = session_user and rolcanlogin and not
      (rolsuper or rolcreaterole or rolcreatedb or rolbypassrls or rolreplication
       or has_database_privilege(current_database(),'CREATE'))
      and not exists (select 1 from pg_namespace n
        where n.nspname in ('private','coding_vault_dev','coding_vault_prod','website_dev','website_prod','blog_dev','blog_prod')
          and has_schema_privilege(n.oid,'USAGE,CREATE'))
      and not exists (select 1 from pg_auth_members m join pg_roles g on m.roleid=g.oid
        where m.member=r.oid and (m.admin_option or m.inherit_option or not m.set_option
          or g.rolname not in (${prefix + 'reader'},${prefix + 'manager'}))) as limited
      from pg_roles r where r.rolname=current_user`);
  if (!login?.limited) throw new KnowledgeError('unavailable');
}

/** The identity comes only from the verified server session. All changes to the pool connection are local. */
export function withKnowledge<T>(
  session: KnowledgeSession,
  mode: 'read' | 'manage',
  work: (context: KnowledgeContext) => Promise<T>
): Promise<T> {
  const { client, principal, stage } = session;
  const config = stages[stage];
  const schema = sql.identifier(config.schema);
  return drizzle(client).transaction(
    async (tx) => {
      await tx.execute(sql`set local search_path = pg_catalog`);
      await requireRestrictedLogin(tx, stage);
      await tx.execute(config[mode]);
      await tx.execute(sql`select
      set_config('bubbles.knowledge_user',${principal.userId},true),
      set_config('bubbles.knowledge_session',${principal.sessionId},true),
      set_config('bubbles.knowledge_credential','',true)`);
      if (mode === 'manage') {
        const [row] = await tx.execute<{ allowed: boolean }>(
          sql`select ${schema}.knowledge_is_owner() as allowed`
        );
        if (!row?.allowed) throw new KnowledgeError('not_found');
      }
      return work({ tx, tables: knowledgeTables[stage], schema });
    },
    { accessMode: mode === 'read' ? 'read only' : 'read write' }
  );
}
