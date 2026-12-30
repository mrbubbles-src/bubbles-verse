import process from 'node:process';

import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import {
  loginUrl,
  restrictedLogin,
  stages,
} from '../../lib/vault/knowledge/access/login';
import { checkBoundaries } from './boundaries';
import { checkCalls, checkTables, ContractError } from './grants';

async function check() {
  const [target, login, ...rest] = process.argv.slice(2);
  if (
    (target !== 'dev' && target !== 'prod') ||
    (login !== 'agent' && login !== 'session') ||
    rest.length
  )
    throw new ContractError('Specify dev or prod and session or agent.');
  const stage = target === 'dev' ? 'development' : 'production';
  const { schema } = stages[stage];
  const agent = login === 'agent';
  const url = loginUrl(login);
  if (!url)
    throw new ContractError('Set the dedicated database URL for this login.');
  const client = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    query_timeout: 10,
    onnotice: () => {},
  });
  try {
    await drizzle(client).transaction(
      async (tx) => {
        await tx.execute(sql`set local search_path = pg_catalog`);
        await tx.execute(sql`set local statement_timeout = '5s'`);
        if (!(await restrictedLogin(tx, stage, agent)))
          throw new ContractError(
            'Check the dedicated login, its memberships, schema isolation and direct grants.'
          );
        await checkBoundaries(tx, schema);
        await checkCalls(tx, schema, 'login');
        await checkTables(tx, schema, 'login');
        const roles = agent
          ? (['agent'] as const)
          : (['read', 'manage', 'contribute'] as const);
        for (const role of roles) {
          await tx.execute(stages[stage][role]);
          await checkCalls(tx, schema, role);
          await checkTables(tx, schema, role);
          await tx.execute(sql`set local role none`);
        }
      },
      { accessMode: 'read only', isolationLevel: 'repeatable read' }
    );
  } finally {
    await client.end({ timeout: 1 });
  }
  console.log('Vault ' + login + ' grants verified for ' + target + '.');
}

try {
  await check();
} catch (error) {
  console.error(
    error instanceof ContractError
      ? error.message
      : 'Grant check failed. Verify the connection and PostgreSQL version.'
  );
  process.exitCode = 1;
}
