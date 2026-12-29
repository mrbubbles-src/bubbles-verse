import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { testPort } from './cluster.mjs';

const reader = new URL('../../../the-coding-vault/', import.meta.url);

/** Run the real build on loopback with only the disposable reader grant. */
export async function withLocalReader(db, dbPort, run) {
  if (!existsSync(new URL('.next/BUILD_ID', reader)))
    throw new Error('Build apps/the-coding-vault before testing the reader.');
  const secret = randomBytes(32).toString('hex');
  await db.unsafe(
    "create role fixture_reader login noinherit password '" + secret + "'"
  );
  await db`grant bv_vault_prod_reader to fixture_reader with inherit false, set true`;
  const port = await testPort();
  const origin = 'http://127.0.0.1:' + port;
  const server = spawn(
    process.execPath,
    [
      fileURLToPath(new URL('node_modules/next/dist/bin/next', reader)),
      'start',
      '--hostname',
      '127.0.0.1',
      '--port',
      String(port),
    ],
    {
      cwd: reader,
      env: {
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
        VERCEL: '1',
        VERCEL_ENV: 'production',
        VERCEL_TARGET_ENV: 'production',
        NEXT_PUBLIC_APP_URL: 'https://vault.example.invalid',
        VAULT_CONTENT_ENABLED: '1',
        THE_CODING_VAULT_ENABLE_NO_DB_FALLBACK: 'false',
        DATABASE_URL:
          'postgres://fixture_reader:' +
          secret +
          '@127.0.0.1:' +
          dbPort +
          '/postgres',
      },
      stdio: ['ignore', 'ignore', 'inherit'],
    }
  );
  const exit = once(server, 'exit');
  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (server.exitCode !== null || server.signalCode !== null) break;
      const ready = await fetch(origin + '/robots.txt', {
        method: 'HEAD',
        redirect: 'error',
        signal: AbortSignal.timeout(2000),
      }).catch(() => null);
      if (ready?.ok) return await run(origin);
      await delay(100);
    }
    throw new Error('Local Vault reader did not start.');
  } finally {
    server.kill('SIGTERM');
    await exit;
  }
}
