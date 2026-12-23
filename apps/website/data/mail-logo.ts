import 'server-only';

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { cacheLife } from 'next/cache';

type Mark = 'icon' | 'logo';

async function png(mark: Mark) {
  'use cache';
  cacheLife('max');
  const file =
    mark === 'icon'
      ? join(process.cwd(), 'build/social/srcicon.png')
      : join(process.cwd(), 'build/social/logo-og.png');
  return new Uint8Array(await readFile(file));
}

/** Keep the original Apple Mail URLs usable with clients that require a transparent PNG. */
export async function mailLogo(mark: Mark) {
  return new Response(await png(mark), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
