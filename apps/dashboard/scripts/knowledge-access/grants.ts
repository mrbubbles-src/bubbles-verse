import type { KnowledgeTransaction } from '@/lib/vault/knowledge/database';

import { isDeepStrictEqual } from 'node:util';

import { sql } from 'drizzle-orm';

const shared = [
  'scopes()',
  'search(uuid,jsonb)',
  'categories(uuid,jsonb)',
  'article(uuid,uuid)',
  'linked_articles(uuid,uuid)',
  'prepare(uuid,uuid,text,uuid,uuid)',
  'submit(uuid,uuid,text,uuid,uuid,text,text,jsonb)',
];
const calls = {
  login: [],
  read: ['readable_spaces()'],
  manage: ['is_owner()', 'invitee(uuid)'],
  agent: [
    ...shared,
    'authenticate()',
    'public_search(jsonb)',
    'public_article(text)',
    'public_prepare(uuid,text,text,text)',
    'public_submit(uuid,text,text,text,text,jsonb)',
  ],
  contribute: [
    ...shared,
    'reference_action(uuid,uuid,jsonb)',
    'issue(uuid,text,text,text,integer,jsonb)',
    'set_release(uuid,uuid,boolean)',
    'revoke(uuid)',
    'credentials_for(uuid)',
    'restrict(uuid,uuid,text)',
    'credential_history(uuid,integer)',
    'issue_public(uuid,text,text,text,integer,jsonb,text[])',
    'public_actions(uuid)',
    'decide(uuid,uuid,uuid,text,text,jsonb)',
    'recover(uuid,uuid,uuid,uuid,text)',
    'review_page(uuid,jsonb)',
    'public_inbox(jsonb)',
    'public_history(uuid,jsonb)',
    'public_publish(uuid,uuid,text)',
  ],
};

type Role = keyof typeof calls;

export class ContractError extends Error {}

export async function checkCalls(
  tx: KnowledgeTransaction,
  area: string,
  role: Role
) {
  const exposed = await tx.execute<{ signature: string; safe: boolean }>(sql`
    select n.nspname||'.'||p.proname||'('||replace(oidvectortypes(p.proargtypes),' ','')||')' as signature,
      p.prosecdef and p.proconfig @> array['search_path=""']
        and not has_function_privilege(p.oid,'EXECUTE WITH GRANT OPTION') as safe
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where (n.nspname in ('coding_vault_dev','coding_vault_prod')
      or (n.nspname='private' and p.proname like 'knowledge_%')
      or (n.nspname='public' and p.proname like 'dashboard_%'))
      and has_function_privilege(p.oid,'EXECUTE')`);
  const expected = calls[role].map((name) => area + '.knowledge_' + name);
  if (
    !exposed.every((row) => row.safe) ||
    !isDeepStrictEqual(
      exposed.map((row) => row.signature).sort(),
      expected.sort()
    )
  )
    throw new ContractError(
      'Check routine grants, signatures and definer settings for the ' +
        role +
        ' role.'
    );
}

const columns = (table: string, access: string, names: string) =>
  names.split(' ').map((column) => [table, access, column].join('.'));

const grants: Partial<Record<Role, string[]>> = {
  read: [
    ...columns('knowledge_spaces', 'SELECT', 'id name'),
    ...columns(
      'space_categories',
      'SELECT',
      'id spaceId parentId name sortOrder'
    ),
    ...columns(
      'knowledge_releases',
      'SELECT',
      'spaceId itemId revisionId releasedAt'
    ),
    ...columns(
      'knowledge_revisions',
      'SELECT',
      'id spaceId itemId categoryId title description serializedContent tags'
    ),
  ],
  manage: [
    'knowledge_spaces.SELECT',
    'space_categories.SELECT',
    'space_memberships.SELECT',
    'space_grants.SELECT',
    'space_grants.INSERT',
    'space_grants.DELETE',
    ...columns('knowledge_spaces', 'INSERT', 'name'),
    ...columns('knowledge_spaces', 'UPDATE', 'name archivedAt'),
    ...columns('space_categories', 'INSERT', 'spaceId parentId name sortOrder'),
    ...columns('space_categories', 'UPDATE', 'parentId name sortOrder'),
    ...columns(
      'space_memberships',
      'INSERT',
      'spaceId authUserId githubProviderId'
    ),
    ...columns('space_memberships', 'UPDATE', 'revokedAt'),
  ],
};

/** Roles have no inherited memberships. Check direct ACLs and PUBLIC including individual columns. */
export async function checkTables(
  tx: KnowledgeTransaction,
  area: string,
  role: Role
) {
  const rows = await tx.execute<{ permission: string; safe: boolean }>(sql`
    with relations as (
      select n.nspname,c.oid,c.relowner,c.relname,c.relacl from pg_class c
        join pg_namespace n on n.oid=c.relnamespace
        where c.relkind in ('r','p','v','m','f','S')
          and n.nspname in ('public','auth','private','coding_vault_dev','coding_vault_prod',
            'blog_dev','blog_prod','website_dev','website_prod')
    ), access as (
      select r.*,null::name as field,g.* from relations r, lateral aclexplode(r.relacl) g
      union all
      select r.*,a.attname,g.* from relations r join pg_attribute a on a.attrelid=r.oid
        and a.attnum>0 and not a.attisdropped, lateral aclexplode(a.attacl) g
    )
    select concat_ws('.',nspname,relname,privilege_type,field) as permission,
      not is_grantable and grantee<>0 and row_security_active(oid) as safe
      from access where grantee in (0,current_user::regrole)
    union all
    select 'owner',false from relations where relowner=current_user::regrole`);
  const expected = (grants[role] ?? []).map((name) => area + '.' + name);
  if (
    !rows.every((row) => row.safe) ||
    !isDeepStrictEqual(
      rows.map((row) => row.permission).sort(),
      expected.sort()
    )
  )
    throw new ContractError(
      'Check table and column privileges and row security for the ' +
        role +
        ' role.'
    );
}
