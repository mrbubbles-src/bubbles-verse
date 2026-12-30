import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { testPort } from './cluster.mjs';

/** Start a local production build with only the supplied environment. */
export async function withLocalApp(
  app,
  env,
  run,
  probe = '/robots.txt',
  expected = 200
) {
  const name = basename(fileURLToPath(app));
  if (!existsSync(new URL('.next/BUILD_ID', app)))
    throw new Error('Build apps/' + name + ' before testing it.');
  const port = await testPort();
  const origin = 'http://127.0.0.1:' + port;
  const server = spawn(
    process.execPath,
    [
      fileURLToPath(new URL('node_modules/next/dist/bin/next', app)),
      'start',
      '--hostname',
      '127.0.0.1',
      '--port',
      String(port),
    ],
    {
      cwd: app,
      env: {
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
        VERCEL: '1',
        VERCEL_ENV: 'production',
        VERCEL_TARGET_ENV: 'production',
        ...env,
      },
      stdio: ['ignore', 'ignore', 'inherit'],
    }
  );
  const exit = once(server, 'exit');
  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (server.exitCode !== null || server.signalCode !== null) break;
      const ready = await fetch(origin + probe, {
        method: 'HEAD',
        redirect: 'error',
        signal: AbortSignal.timeout(2000),
      }).catch(() => null);
      if (ready?.status === expected) return await run(origin);
      await delay(100);
    }
    throw new Error('Local ' + name + ' did not start.');
  } finally {
    server.kill('SIGTERM');
    await exit;
  }
}
