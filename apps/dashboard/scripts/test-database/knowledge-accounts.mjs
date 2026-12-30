import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

import postgres from 'postgres';

async function bind(db, login, provider, role) {
  const id = randomUUID();
  const session = randomUUID();
  const email = login + '@example.invalid';
  const data = { email, sub: provider, email_verified: true, user_name: login };
  await db`insert into auth.users (id,email,email_confirmed_at,raw_app_meta_data)
    values (${id},${email},now(),'{"provider":"github"}')`;
  await db`insert into auth.identities(user_id,provider,provider_id,identity_data)
    values (${id},'github',${provider},${JSON.stringify(data)}::jsonb)`;
  await db`insert into auth.sessions(id,user_id) values (${session},${id})`;
  await db`insert into auth.mfa_amr_claims values (${session},'oauth')`;
  await db`insert into private.dashboard_github_allowlist(github_username,email,user_role)
    values (${login},${email},${role})`;
  const [binding] =
    await db`select private.bind_dashboard_github(${id}, ${session}) as valid`;
  assert(binding.valid);
  return { id, session, provider };
}

export async function knowledgeActors(db) {
  const [owner] =
    await db`select b.auth_user_id as id, s.id as session, b.github_provider_id as provider
    from private.dashboard_github_bindings b join auth.sessions s on s.user_id=b.auth_user_id
    where b.github_username='fixture'`;
  return {
    owner,
    member: await bind(db, 'member', '45001', 'guest_author'),
    outsider: await bind(db, 'outside', '45002', 'owner'),
  };
}

/** A single reused, non-admin connection with roles for only one environment. */
export async function withKnowledgeLogin(db, port, stage, run, agent = false) {
  const login = 'fixture_knowledge_' + stage + (agent ? '_agent' : '');
  const secret = randomBytes(32).toString('hex');
  const prefix = 'bv_vault_' + stage + '_knowledge_';
  await db.unsafe(
    'create role ' + login + " login noinherit password '" + secret + "'"
  );
  const roles = agent ? ['agent'] : ['reader', 'manager', 'contributor'];
  await db.unsafe(
    'grant ' +
      roles.map((role) => prefix + role).join(',') +
      ' to ' +
      login +
      ' with inherit false, set true'
  );
  const url =
    'postgres://' + login + ':' + secret + '@127.0.0.1:' + port + '/postgres';
  const pool = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    await run(pool, url);
  } finally {
    await pool.end();
  }
}
