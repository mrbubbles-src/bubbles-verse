import type { KnowledgeTransaction } from '@/lib/vault/knowledge/database';

import { isDeepStrictEqual } from 'node:util';

import { sql } from 'drizzle-orm';

import { ContractError } from './grants';

const protectedTables = [
  'space_grants',
  'space_memberships',
  'space_categories',
  'knowledge_owner',
  'knowledge_spaces',
  'knowledge_items',
  'knowledge_releases',
  'knowledge_revisions',
  'knowledge_references',
  'knowledge_credentials',
  'credential_events',
  'credential_grants',
  'knowledge_events',
  'knowledge_proposals',
  'publication_grants',
  'publication_versions',
  'publication_proposals',
];
const policies = [
  'knowledge_spaces.readable.r.reader',
  'space_categories.readable.r.reader',
  'knowledge_releases.readable.r.reader',
  'knowledge_revisions.readable.r.reader',
  'knowledge_spaces.manage_spaces.*.manager',
  'space_categories.manage_tree.*.manager',
  'space_memberships.list_members.r.manager',
  'space_memberships.add_member.a.manager',
  'space_memberships.revoke_member.w.manager',
  'space_grants.list_grants.r.manager',
  'space_grants.add_grant.a.manager',
  'space_grants.remove_grant.d.manager',
];

export async function checkBoundaries(tx: KnowledgeTransaction, area: string) {
  const rolePrefix = area.replace('coding_', 'bv_') + '_knowledge_';
  const names = sql.join(
    protectedTables.map((name) => sql`${name}`),
    sql`,`
  );
  const namespace = sql`(select oid from pg_namespace where nspname=${area})`;
  const tables = await tx.execute<{ name: string; guarded: boolean }>(sql`
    select relname as name,relrowsecurity as guarded from pg_class
      where relnamespace=${namespace} and relkind='r' and relname in (${names})`);
  if (
    !tables.every((row) => row.guarded) ||
    !isDeepStrictEqual(
      tables.map((row) => row.name).sort(),
      [...protectedTables].sort()
    )
  )
    throw new ContractError(
      'Missing protected table or inactive row security.'
    );
  const guards = await tx.execute<{ policy: string; safe: boolean }>(sql`
    select concat_ws('.',c.relname,p.polname,p.polcmd,substr(r.rolname,length(${rolePrefix})+1)) as policy,
      p.polpermissive and cardinality(p.polroles)=1 and starts_with(r.rolname,${rolePrefix}) as safe
    from pg_policy p join pg_class c on c.oid=p.polrelid left join pg_roles r on r.oid=p.polroles[1]
      where c.relnamespace=${namespace} and c.relname in (${names})`);
  if (
    !guards.every((row) => row.safe) ||
    !isDeepStrictEqual(
      guards.map((row) => row.policy).sort(),
      [...policies].sort()
    )
  )
    throw new ContractError('Unexpected row policies or policy roles.');

  const [leak] = await tx.execute(sql`
    select 1 from pg_roles a where a.rolname in ('anon','authenticated','service_role','bv_author_card_reader',
      'bv_vault_dev_reader','bv_vault_dev_writer','bv_vault_prod_reader','bv_vault_prod_writer')
      and (exists(select from pg_roles k where starts_with(k.rolname,${rolePrefix}) and pg_has_role(a.oid,k.oid,'MEMBER'))
        or exists(select from pg_proc p where p.pronamespace=${namespace} and starts_with(p.proname,'knowledge_')
          and has_function_privilege(a.oid,p.oid,'EXECUTE'))
        or exists(select from pg_class c where c.relnamespace=${namespace} and c.relname in (${names})
          and (has_any_column_privilege(a.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES')
            or has_table_privilege(a.oid,c.oid,'DELETE,TRUNCATE,TRIGGER,MAINTAIN')))) limit 1`);
  if (leak)
    throw new ContractError(
      'Check isolation from public application and Supabase roles.'
    );
}
