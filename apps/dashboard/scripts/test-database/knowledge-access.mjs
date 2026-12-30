import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const check = fileURLToPath(
  new URL('../knowledge-access/check.mts', import.meta.url)
);

export function knowledgeLoginChecks({ sessionUrl, agentUrl }, scope) {
  function verify(target, profile, url, diagnosis) {
    const setting =
      profile === 'session'
        ? 'VAULT_KNOWLEDGE_DATABASE_URL'
        : 'VAULT_AGENT_DATABASE_URL';
    const result = spawnSync(
      process.execPath,
      ['--no-env-file', '--conditions=react-server', check, target, profile],
      {
        env: { [setting]: url, DATABASE_URL: agentUrl },
        encoding: 'utf8',
        timeout: 15000,
      }
    );
    const output = result.stdout + result.stderr;
    for (const candidate of [agentUrl, sessionUrl]) {
      const { username, password } = new URL(candidate);
      assert(!output.includes(username) && !output.includes(password));
    }
    assert.equal(result.status, diagnosis ? 1 : 0, output);
    assert.match(output, diagnosis ?? /grants verified/);
  }
  const session = (reason) => verify(scope, 'session', sessionUrl, reason);
  const agent = (reason) => verify(scope, 'agent', agentUrl, reason);
  return { session, agent, verify };
}

export async function testKnowledgeAccess(
  { sessionUrl, agentUrl, db, area },
  scope
) {
  const { session, agent, verify } = knowledgeLoginChecks(
    { sessionUrl, agentUrl },
    scope
  );
  session();
  agent();
  verify('preview', 'agent', agentUrl, /Specify dev or prod/);
  verify(scope, 'agent', '', /dedicated database URL/);
  verify(
    scope,
    'agent',
    'https://test@localhost/invalid',
    /dedicated database URL/
  );
  verify(
    scope,
    'session',
    'postgres://localhost/invalid',
    /dedicated database URL/
  );
  verify(scope, 'agent', sessionUrl, /dedicated login/);
  verify(
    scope === 'dev' ? 'prod' : 'dev',
    'session',
    sessionUrl,
    /dedicated login/
  );

  async function drift(change, repair, expectFailure) {
    await db.unsafe(change);
    try {
      expectFailure();
    } finally {
      await db.unsafe(repair);
    }
  }
  const prefix = 'bv_vault_' + scope + '_knowledge_';
  const table = area + '.knowledge_revisions';
  await drift(
    'alter table ' + table + ' disable row level security',
    'alter table ' + table + ' enable row level security',
    () => agent(/row security/)
  );
  await drift(
    'create policy unlisted on ' + table + ' for select using (true)',
    'drop policy unlisted on ' + table,
    () => session(/row policies/)
  );
  const read = 'select (sources) on ' + table + ' ';
  await drift(
    'grant ' + read + 'to ' + prefix + 'reader',
    'revoke ' + read + 'from ' + prefix + 'reader',
    () => session(/table and column/)
  );
  await drift(
    'grant ' + read + 'to bv_vault_' + scope + '_reader',
    'revoke ' + read + 'from bv_vault_' + scope + '_reader',
    () => agent(/isolation from public/)
  );
  const call = 'execute on function ' + area + '.knowledge_revoke(uuid) ';
  await drift(
    'grant ' + call + 'to ' + prefix + 'agent',
    'revoke ' + call + 'from ' + prefix + 'agent',
    () => agent(/routine grants/)
  );
  await drift(
    'revoke ' + call + 'from ' + prefix + 'contributor',
    'grant ' + call + 'to ' + prefix + 'contributor',
    () => session(/routine grants/)
  );
  const auth = 'function ' + area + '.knowledge_authenticate()';
  await drift(
    'alter ' + auth + ' set search_path=public',
    'alter ' + auth + " set search_path=''",
    () => agent(/definer settings/)
  );
  session();
  agent();
  console.log('Verified read-only login checks and permission drift in', scope);
}
