import 'server-only';

import { randomUUID } from 'node:crypto';
import {
  lstat,
  mkdir,
  open,
  readFile,
  rename,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { z } from 'zod';

const session = z.object({
  profileId: z.uuid(),
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expiresAt: z.number().positive(),
  scopes: z.array(z.string()),
});

const registration = z.object({
  id: z.uuid(),
  label: z.string().min(1),
  clientId: z.string().min(1),
  subject: z.string().min(1),
  welcomed: z.boolean(),
});

// Keep registrations distinct even when the owner uses the same email in two workspaces.
// Only one session may be active at a time. Switching requires signing out first.
const localAccount = z.object({
  hostId: z.string().startsWith('urn:uuid:'),
  profiles: z.array(registration),
  session: session.optional(),
});

export type LocalAccount = z.infer<typeof localAccount>;
export type LocalSession = z.infer<typeof session>;

async function privatePath(path: string, type: 'directory' | 'file') {
  const stat = await lstat(path);
  const matches = type === 'directory' ? stat.isDirectory() : stat.isFile();
  if (
    !matches ||
    stat.uid !== process.getuid?.() ||
    (stat.mode & 0o077) !== 0
  ) {
    throw new Error('Unsafe local ChatGPT storage');
  }
}

async function load(path: string): Promise<LocalAccount | null> {
  try {
    await privatePath(path, 'file');
    return localAccount.parse(JSON.parse(await readFile(path, 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

// A second tab can arrive during an OAuth refresh. Read the rotated tokens
// after the writer releases the lock, without ever taking over a live lock.
async function acquire(lock: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await open(lock, 'wx', 0o600);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || attempt >= 10)
        throw error;
      await delay(Math.min(25 * 2 ** attempt, 400));
    }
  }
}

/**
 * Only the local Next dev process uses this store. Hold an exclusive lock while
 * rotating credentials, also across hot reloads, and replace the entire record at once.
 */
export async function withLocalAccount<T>(
  userId: string,
  work: (account: LocalAccount) => Promise<T> | T
): Promise<T> {
  if (
    process.env.NODE_ENV !== 'development' ||
    process.env.VERCEL_ENV ||
    process.env.VERCEL ||
    process.env.VERCEL_URL ||
    process.env.VERCEL_TARGET_ENV
  ) {
    throw new Error('Local development only');
  }
  const id = z.uuid().parse(userId);
  const directory = join(
    homedir(),
    '.config',
    'bubbles-verse',
    'dashboard-chatgpt'
  );
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await privatePath(directory, 'directory');

  const path = join(directory, id + '.json');
  const lock = path + '.lock';
  const handle = await acquire(lock);
  try {
    const saved = await load(path);
    const before = JSON.stringify(saved);
    const account: LocalAccount = saved ?? {
      hostId: 'urn:uuid:' + randomUUID(),
      profiles: [],
    };
    const result = await work(account);
    const data = JSON.stringify(localAccount.parse(account));
    if (before !== data) {
      const temp = path + '.' + randomUUID();
      try {
        await writeFile(temp, data, { mode: 0o600, flag: 'wx' });
        await rename(temp, path);
      } finally {
        await unlink(temp).catch(() => undefined);
      }
    }
    return result;
  } finally {
    await handle.close();
    await unlink(lock);
  }
}
