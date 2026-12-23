import 'server-only';

import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

/** Only the local, opted-in owner flow imports this file. Never load the rest
 * of the monorepo's environment into Next.js or inject values into a build. */
export async function readLocalApiKey() {
  if (
    process.env.NODE_ENV !== 'development' ||
    process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.VERCEL_URL ||
    process.env.VERCEL_TARGET_ENV
  )
    return;
  try {
    const file = await open(
      resolve(process.cwd(), '../../.env.local'),
      constants.O_RDONLY | constants.O_NOFOLLOW
    );
    try {
      if (!(await file.stat()).isFile()) return;
      return parseEnv(await file.readFile('utf8')).OPENAI_API_KEY?.trim();
    } finally {
      await file.close();
    }
  } catch {
    // A missing root file or a rejected symlink must not select another key.
    return undefined;
  }
}
