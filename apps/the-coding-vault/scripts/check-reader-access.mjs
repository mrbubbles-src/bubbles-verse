import process from 'node:process';
import { isDeepStrictEqual } from 'node:util';

import postgres from 'postgres';

const target = process.argv[2];
const role = 'bv_vault_' + target + '_reader';
const schema = 'coding_vault_' + target;
const columns = {
  content_items:
    'id title slug description status serializedContent authorProfileId createdAt updatedAt publishedAt',
  content_item_tags: 'contentItemId tag',
  vault_entries: 'contentItemId primaryCategoryId',
  vault_categories: 'id name slug sortOrder parentId',
  published_category_headers: 'id name slug sortOrder iconKey',
};

class ContractError extends Error {}

function requireAccess(ok, message) {
  if (!ok) throw new ContractError(message);
}

async function checkPrincipal(tx, reader) {
  const [principal] = await tx`
    select current_user = session_user as original,
      not (rolsuper or rolcreaterole or rolcreatedb or rolbypassrls or rolreplication
        or has_database_privilege(current_database(), 'CREATE')) as limited,
      rolcanlogin as login
    from pg_roles where rolname = current_user`;
  requireAccess(
    principal?.limited &&
      principal.original === !reader &&
      principal.login === !reader,
    'Use a dedicated, unprivileged login and a non-login reader.'
  );
  const grants = await tx`
    select r.rolname, m.admin_option, m.inherit_option, m.set_option
    from pg_auth_members m join pg_roles r on r.oid = m.roleid
    where m.member = current_user::regrole`;
  const [grant] = grants;
  requireAccess(
    reader
      ? grants.length === 0
      : grants.length === 1 &&
          grant.rolname === role &&
          !grant.admin_option &&
          !grant.inherit_option &&
          grant.set_option,
    'The login must only be able to SET the expected reader role.'
  );
}

async function checkPrivileges(tx, reader) {
  const schemas = await tx`
    select nspname, has_schema_privilege(oid, 'CREATE,USAGE WITH GRANT OPTION') as elevated
    from pg_namespace
    where nspname in ('public','private','coding_vault_prod','coding_vault_dev',
                      'blog_dev','blog_prod','website_dev','website_prod')
    and (has_schema_privilege(oid, 'CREATE') or
      (nspname <> 'public' and has_schema_privilege(oid, 'USAGE')))`;
  requireAccess(
    isDeepStrictEqual(
      [...schemas],
      reader ? [{ nspname: schema, elevated: false }] : []
    ),
    'Unexpected schema access.'
  );
  const [routine] = await tx`
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('coding_vault_dev','coding_vault_prod')
    and has_schema_privilege(n.oid, 'USAGE') and has_function_privilege(p.oid, 'EXECUTE')
    limit 1`;
  requireAccess(!routine, 'Unexpected Vault function access.');
  const objects = await tx`
    select n.nspname, c.relname, c.relkind,
      row_security_active(c.oid) as guarded,
      has_table_privilege(c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
        or has_any_column_privilege(c.oid, 'INSERT,UPDATE,REFERENCES,SELECT WITH GRANT OPTION') as broad,
      array(select a.attname::text from pg_attribute a where a.attrelid=c.oid
        and a.attnum > 0 and not a.attisdropped
        and has_column_privilege(c.oid, a.attnum, 'SELECT')) as readable
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('public','auth','private','coding_vault_prod','coding_vault_dev',
                       'blog_dev','blog_prod','website_dev','website_prod')
      and c.relkind in ('r','p','v','m','f')`;
  const expected = new Map();
  if (reader) {
    for (const [table, names] of Object.entries(columns)) {
      expected.set(schema + '.' + table, names.split(' ').sort());
    }
    expected.set('public.profiles', ['avatarUrl', 'displayName', 'id']);
  }
  for (const row of objects) {
    requireAccess(!row.broad, 'Unexpected table, write or delegation rights.');
    if (!row.readable.length) continue;
    const key = row.nspname + '.' + row.relname;
    requireAccess(
      isDeepStrictEqual(expected.get(key), row.readable.sort()),
      'Unexpected readable columns.'
    );
    requireAccess(
      row.relname === 'published_category_headers'
        ? row.relkind === 'v'
        : row.guarded,
      'Missing reader view or inactive row security.'
    );
    expected.delete(key);
  }
  requireAccess(expected.size === 0, 'Missing reader columns.');
}

async function check() {
  requireAccess(['dev', 'prod'].includes(target), 'Specify dev or prod.');
  const url = process.env.DATABASE_URL;
  requireAccess(url && new URL(url).username, 'Set the reader DATABASE_URL.');
  const db = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    query_timeout: 10,
    onnotice: () => {},
  });
  try {
    await db.begin('read only', async (tx) => {
      await tx`set local search_path = pg_catalog`;
      await tx`set local statement_timeout = '5s'`;
      await checkPrincipal(tx, false);
      await checkPrivileges(tx, false);
      if (target === 'dev') await tx`set local role bv_vault_dev_reader`;
      else await tx`set local role bv_vault_prod_reader`;
      await checkPrincipal(tx, true);
      await checkPrivileges(tx, true);
    });
  } finally {
    await db.end({ timeout: 1 });
  }
}

try {
  await check();
  console.log('Vault reader grants verified for ' + target + '.');
} catch (error) {
  // Never print provider diagnostics, credentials, object names or URLs.
  console.error(
    error instanceof ContractError
      ? error.message
      : 'Reader check failed. Verify the connection and PostgreSQL version.'
  );
  process.exitCode = 1;
}
