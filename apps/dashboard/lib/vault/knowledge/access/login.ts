import 'server-only';

import type { ApplicationStage } from '@bubbles/database-access/environment';

import { sql } from 'drizzle-orm';

import type { KnowledgeTransaction } from '../database';

/** Require a named PostgreSQL login. Never let a malformed URL fall back to process defaults. */
export function loginUrl(login: 'session' | 'agent') {
  const raw = (
    login === 'agent'
      ? process.env.VAULT_AGENT_DATABASE_URL
      : process.env.VAULT_KNOWLEDGE_DATABASE_URL
  )?.trim();
  const url = raw && URL.parse(raw);
  return url &&
    ['postgres:', 'postgresql:'].includes(url.protocol) &&
    url.username &&
    url.hostname &&
    !url.hash
    ? raw
    : undefined;
}

export const stages = {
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

/** Reject administrative, inherited and cross-environment logins before any role switch. */
export async function restrictedLogin(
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
  const area = stages[stage].schema;
  const [login] = await tx.execute<{ limited: boolean }>(sql`
    with application_schemas as (
      select oid, nspname from pg_namespace where nspname in
        ('public','private','auth','coding_vault_dev','coding_vault_prod','website_dev','website_prod','blog_dev','blog_prod')
    )
    select current_user = session_user and rolcanlogin and not rolinherit and not
      (rolsuper or rolcreaterole or rolcreatedb or rolbypassrls or rolreplication
       or has_database_privilege(current_database(),'CREATE'))
      and not exists (select 1 from application_schemas n
        where has_schema_privilege(n.oid,'CREATE,USAGE WITH GRANT OPTION')
          or (n.nspname <> 'public' and has_schema_privilege(n.oid,'USAGE')))
      and (select count(distinct roleid) from pg_auth_members where member=r.oid)=${roles.length}
      and not exists (select 1 from pg_auth_members m join pg_roles g on m.roleid=g.oid
        where m.member=r.oid and (m.admin_option or m.inherit_option or not m.set_option
          or g.rolcanlogin or g.rolinherit or g.rolsuper or g.rolcreaterole or g.rolcreatedb
          or g.rolbypassrls or g.rolreplication or exists(select from pg_auth_members where member=g.oid)
          or has_database_privilege(g.oid, current_database(), 'CREATE')
          or not has_schema_privilege(g.oid, ${area}, 'USAGE')
          or exists(select from application_schemas n
            where has_schema_privilege(g.oid,n.oid,'CREATE,USAGE WITH GRANT OPTION')
              or (n.nspname not in ('public',${area}) and has_schema_privilege(g.oid,n.oid,'USAGE')))
          or g.rolname not in (${allowed})))
      -- Neither the login nor a function-only role may have direct access
      -- to data, even via one column or a grant to PUBLIC.
      and not exists (
        select from pg_class c join application_schemas n on n.oid=c.relnamespace
        cross join pg_roles g
        where c.relkind in ('r','p','v','m','f')
          and (g.oid=r.oid or g.rolname=${prefix + (agent ? 'agent' : 'contributor')})
          and (has_table_privilege(g.oid,c.oid,'DELETE,TRUNCATE,TRIGGER,MAINTAIN')
            or has_any_column_privilege(g.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES'))
      ) as limited
      from pg_roles r where r.rolname=current_user`);
  return login?.limited === true;
}
