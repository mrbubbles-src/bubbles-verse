import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import {
  appendFileSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

import { executable } from '../test-helpers/executable.mjs';

const host = '127.0.0.1';
const fixture = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const migrations = fileURLToPath(new URL('../../drizzle/', import.meta.url));

/** Reproduce an earlier installation with the same SQL bytes and Drizzle migrator. */
function initialJournal(root, through) {
  if (!through) return migrations;
  const journal = JSON.parse(
    readFileSync(join(migrations, 'meta/_journal.json'), 'utf8')
  );
  const end = journal.entries.findIndex((entry) => entry.tag === through);
  if (end < 0) throw new Error('Unknown fixture baseline');
  const initial = join(root, 'baseline');
  mkdirSync(join(initial, 'meta'), { recursive: true });
  journal.entries = journal.entries.slice(0, end + 1);
  writeFileSync(join(initial, 'meta/_journal.json'), JSON.stringify(journal));
  for (const { tag } of journal.entries) {
    const file = tag + '.sql';
    copyFileSync(join(migrations, file), join(initial, file));
  }
  return initial;
}

export async function testPort() {
  const server = createServer().listen(0, host);
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** Export only the disposable database. Restore into an empty sibling with the same cluster roles. */
function backup(sql, root, port, password) {
  const file = join(root, 'fixture.dump');
  const passfile = join(root, 'pgpass');
  writeFileSync(
    passfile,
    host + ':' + port + ':*:postgres:' + password + '\n',
    {
      flag: 'wx',
      mode: 0o600,
    }
  );
  const options = {
    env: {
      PGHOST: host,
      PGPORT: String(port),
      PGUSER: 'postgres',
      PGPASSFILE: passfile,
    },
    timeout: 60000,
  };
  execFileSync(
    executable('pg_dump'),
    ['--no-password', '--format=custom', '--file', file, '--dbname=postgres'],
    options
  );
  return async () => {
    await sql`create database vault_recovery template template0`;
    execFileSync(
      executable('pg_restore'),
      [
        '--no-password',
        '--single-transaction',
        '--exit-on-error',
        '--dbname=vault_recovery',
        file,
      ],
      options
    );
    return 'vault_recovery';
  };
}

/** Own the cluster from initdb through shutdown. Never migrate an existing URL. */
export async function withTestDatabase(run, { through } = {}) {
  const port = await testPort();
  const password = randomBytes(32).toString('hex');
  const root = mkdtempSync(join(tmpdir(), 'dashboard-postgres-'));
  const data = join(root, 'data');
  const secret = join(root, 'password');
  let started = false;
  try {
    writeFileSync(secret, password + '\n', { mode: 0o600 });
    execFileSync('initdb', [
      '-D',
      data,
      '--username=postgres',
      '--auth=scram-sha-256',
      '--pwfile=' + secret,
      '--encoding=UTF8',
      '--locale=C',
      '--no-sync',
    ]);
    appendFileSync(
      join(data, 'postgresql.conf'),
      [
        '',
        "listen_addresses = '127.0.0.1'",
        "unix_socket_directories = ''",
        'port = ' + port,
        '',
      ].join('\n')
    );
    execFileSync('pg_ctl', [
      '-D',
      data,
      '-l',
      join(root, 'server.log'),
      '-w',
      'start',
    ]);
    started = true;
    const sql = postgres({
      host,
      port,
      password,
      database: 'postgres',
      username: 'postgres',
      prepare: false,
      max: 3,
      onnotice: () => {},
    });
    try {
      await sql.unsafe(fixture('./supabase.sql'));
      const install = (migrationsFolder) =>
        migrate(drizzle(sql), {
          migrationsFolder,
          migrationsSchema: 'drizzle',
          migrationsTable: '__dashboard_migrations',
        });
      await install(initialJournal(root, through));
      await sql.unsafe(fixture('./owner.sql'));
      return await run(
        sql,
        port,
        () => install(migrations),
        () => backup(sql, root, port, password)
      );
    } finally {
      await sql.end();
    }
  } finally {
    if (started)
      execFileSync('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
    rmSync(root, { force: true, recursive: true });
  }
}
