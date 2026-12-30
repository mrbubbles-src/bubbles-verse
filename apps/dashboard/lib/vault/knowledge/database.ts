import 'server-only';

import type { KnowledgeTables } from '@/drizzle/db/knowledge';
import type { DashboardPrincipal } from '@/lib/auth/allowed-identities';
import type { ApplicationStage } from '@bubbles/database-access/environment';
import type { BubblesPostgresClient } from '@bubbles/database-access/postgres';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import { getCachedBubblesPostgresClient } from '@bubbles/database-access/postgres';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';

import type { OAuthCredential } from './oauth/token';
import { knowledgeTables } from '@/drizzle/db/knowledge';

export type KnowledgeSession = {
  stage: ApplicationStage;
  client: BubblesPostgresClient;
  principal: Pick<DashboardPrincipal, 'userId' | 'sessionId'>;
};

export type AgentSession = {
  stage: ApplicationStage;
  client: BubblesPostgresClient;
  credential:
    { id: string; digest: string; audience: 'api' | 'mcp' } | OAuthCredential;
};

export class KnowledgeError extends Error {
  constructor(
    public readonly reason:
      | 'not_found'
      | 'conflict'
      | 'invalid'
      | 'unavailable'
      | 'unauthorized'
      | 'rate_limited'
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
    contribute: sql`set local role bv_vault_dev_knowledge_contributor`,
    agent: sql`set local role bv_vault_dev_knowledge_agent`,
  },
  production: {
    schema: 'coding_vault_prod',
    read: sql`set local role bv_vault_prod_knowledge_reader`,
    manage: sql`set local role bv_vault_prod_knowledge_manager`,
    contribute: sql`set local role bv_vault_prod_knowledge_contributor`,
    agent: sql`set local role bv_vault_prod_knowledge_agent`,
  },
} as const;

export function knowledgeClient(
  stage: ApplicationStage,
  login: 'session' | 'agent' = 'session'
) {
  const databaseUrl = (
    login === 'agent'
      ? process.env.VAULT_AGENT_DATABASE_URL
      : process.env.VAULT_KNOWLEDGE_DATABASE_URL
  )?.trim();
  if (!databaseUrl || !URL.parse(databaseUrl)?.username)
    throw new KnowledgeError('unavailable');
  return getCachedBubblesPostgresClient({
    appKey: 'vault-knowledge-' + login + '-' + stage,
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
  stage: ApplicationStage,
  agent = false
) {
  const prefix =
    stage === 'development'
      ? 'bv_vault_dev_knowledge_'
      : 'bv_vault_prod_knowledge_';
  const roles = agent ? ['agent'] : ['reader', 'manager', 'contributor'];
  const allowed = sql.join(
    roles.map((role) => sql`${prefix + role}`),
    sql`,`
  );
  const [login] = await tx.execute<{ limited: boolean }>(sql`
    select current_user = session_user and rolcanlogin and not rolinherit and not
      (rolsuper or rolcreaterole or rolcreatedb or rolbypassrls or rolreplication
       or has_database_privilege(current_database(),'CREATE'))
      and not exists (select 1 from pg_namespace n
        where n.nspname in ('private','coding_vault_dev','coding_vault_prod','website_dev','website_prod','blog_dev','blog_prod')
          and has_schema_privilege(n.oid,'USAGE,CREATE'))
      and (select count(distinct roleid) from pg_auth_members where member=r.oid)=${roles.length}
      and not exists (select 1 from pg_auth_members m join pg_roles g on m.roleid=g.oid
        where m.member=r.oid and (m.admin_option or m.inherit_option or not m.set_option
          or g.rolcanlogin or g.rolinherit or g.rolsuper or g.rolcreaterole or g.rolcreatedb
          or g.rolbypassrls or g.rolreplication or exists(select from pg_auth_members where member=g.oid)
          or g.rolname not in (${allowed}))) as limited
      from pg_roles r where r.rolname=current_user`);
  if (!login?.limited) throw new KnowledgeError('unavailable');
}

/** The identity comes only from the verified server session. All changes to the pool connection are local. */
export function withKnowledge<T>(
  session: KnowledgeSession,
  mode: 'read' | 'manage' | 'contribute',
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
      set_config('bubbles.knowledge_authenticated','',true),
      set_config('bubbles.knowledge_audience','',true),
      set_config('bubbles.knowledge_oauth_scopes','',true),
      set_config('bubbles.knowledge_oauth_exp','',true),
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

export type KnowledgeCaller = KnowledgeSession | AgentSession;

/** Agent and browser connections never share a login. Both use the same content operations. */
export async function withCaller<T>(
  session: KnowledgeCaller,
  work: (context: KnowledgeContext) => Promise<T>
): Promise<T> {
  if ('principal' in session) return withKnowledge(session, 'contribute', work);
  const { client, credential, stage } = session;
  const consent = credential.audience === 'mcp_oauth' ? credential : null;
  const config = stages[stage];
  const schema = sql.identifier(config.schema);
  const outcome = await drizzle(client).transaction(async (tx) => {
    await tx.execute(sql`set local search_path = pg_catalog`);
    await requireRestrictedLogin(tx, stage, true);
    await tx.execute(config.agent);
    await tx.execute(sql`select
      set_config('bubbles.knowledge_user','',true),
      set_config('bubbles.knowledge_session','',true),
      set_config('bubbles.knowledge_authenticated','',true),
      set_config('bubbles.knowledge_credential',${credential.id},true),
      set_config('bubbles.knowledge_proof',${credential.digest},true),
      set_config('bubbles.knowledge_oauth_scopes',${consent?.scopes.join(' ') ?? ''},true),
      set_config('bubbles.knowledge_oauth_exp',${consent?.expires.toString() ?? ''},true),
      set_config('bubbles.knowledge_audience',${credential.audience},true)`);
    const [result] = await tx.execute<{ outcome: string }>(
      sql`select ${schema}.knowledge_authenticate() as outcome`
    );
    if (result?.outcome !== 'ready')
      throw new KnowledgeError(
        result?.outcome === 'rate_limited' ? 'rate_limited' : 'unauthorized'
      );
    // Keep metering even a denied operation. Roll back its effects to a
    // savepoint before committing the request count in the outer transaction.
    try {
      const data = await tx.transaction((inner) =>
        work({ tx: inner, tables: knowledgeTables[stage], schema })
      );
      return { ok: true as const, data };
    } catch (error) {
      return { ok: false as const, error };
    }
  });
  if (!outcome.ok) throw outcome.error;
  return outcome.data;
}
