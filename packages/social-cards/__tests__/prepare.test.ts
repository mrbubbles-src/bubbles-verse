import {
  mkdtemp,
  readFile,
  rm,
  stat,
  utimes,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
} from 'next/constants.js';

import sharp from 'sharp';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { withSocialCards } from '../src/prepare';

let root: string;
const old = new Date('2001-01-01T00:00:00Z');

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'social-cards-'));
  vi.spyOn(process, 'cwd').mockReturnValue(root);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});

async function artwork(color: string) {
  const path = join(root, color + '.png');
  await sharp({
    create: { width: 20, height: 20, channels: 4, background: color },
  })
    .png()
    .toFile(path);
  return path;
}

it('leaves request-time configuration independent of local artwork', async () => {
  const config = { reactStrictMode: true };
  const configure = withSocialCards(config, { mascot: 'missing.png' });
  expect(await configure(PHASE_PRODUCTION_SERVER)).toBe(config);
  await expect(stat(join(root, 'build'))).rejects.toMatchObject({
    code: 'ENOENT',
  });
});

it('reuses unchanged images and rebuilds just the changed website source', async () => {
  const portrait = await artwork('blue');
  const shared = await artwork('green');
  const configure = withSocialCards(
    {},
    {
      portrait,
      skyline: shared,
      logo: shared,
      icon: shared,
    }
  );
  const dir = join(root, 'build/social');
  const photo = join(dir, 'portrait.jpg');
  const logo = join(dir, 'logo-og.png');
  await configure(PHASE_DEVELOPMENT_SERVER);
  const bytes = await readFile(photo);
  await utimes(photo, old, old);
  await utimes(logo, old, old);
  await configure(PHASE_PRODUCTION_BUILD);
  expect((await stat(photo)).mtimeMs).toBe(old.getTime());

  await writeFile(portrait, await readFile(shared));
  await utimes(portrait, old, old);
  await configure(PHASE_PRODUCTION_BUILD);
  expect((await readFile(photo)).equals(bytes)).toBe(false);
  expect((await stat(logo)).mtimeMs).toBe(old.getTime());
});

it('repairs invalid or missing files and never uses an output without its source', async () => {
  const mascot = await artwork('red');
  const configure = withSocialCards({}, { mascot });
  const file = join(root, 'build/social/mascot.png');
  await configure(PHASE_PRODUCTION_BUILD);
  const bytes = await readFile(file);
  await writeFile(file, 'damaged');
  await configure(PHASE_DEVELOPMENT_SERVER);
  expect(await readFile(file)).toEqual(bytes);

  await rm(file);
  await configure(PHASE_PRODUCTION_BUILD);
  expect(await readFile(file)).toEqual(bytes);

  await writeFile(file + '.sha256', 'invalid');
  await configure(PHASE_PRODUCTION_BUILD);
  expect(await readFile(file + '.sha256', 'utf8')).not.toBe('invalid');
  await rm(mascot);
  await expect(configure(PHASE_PRODUCTION_BUILD)).rejects.toMatchObject({
    code: 'ENOENT',
  });
});
