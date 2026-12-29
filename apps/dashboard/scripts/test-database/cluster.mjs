import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import {
  appendFileSync,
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

const host = '127.0.0.1';
const fixture = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');

export async function testPort() {
  const server = createServer().listen(0, host);
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** Own the cluster from initdb through shutdown. Never migrate an existing URL. */
export async function withTestDatabase(run) {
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
      await migrate(drizzle(sql), {
        migrationsFolder: fileURLToPath(
          new URL('../../drizzle/', import.meta.url)
        ),
        migrationsSchema: 'drizzle',
        migrationsTable: '__dashboard_migrations',
      });
      await sql.unsafe(fixture('./owner.sql'));
      return await run(sql, port);
    } finally {
      await sql.end();
    }
  } finally {
    if (started)
      execFileSync('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
    rmSync(root, { force: true, recursive: true });
  }
}
