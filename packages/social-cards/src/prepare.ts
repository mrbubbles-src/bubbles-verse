import type { NextConfig } from 'next';
import type { JpegOptions, PngOptions, ResizeOptions } from 'sharp';

import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} from 'next/constants.js';

type Artwork =
  | { mascot: string }
  | { portrait: string; skyline: string; logo: string; icon: string };

function digest(bytes: Buffer | string) {
  return createHash('sha256').update(bytes).digest('hex');
}

/**
 * Prepare local images before Next compiles the routes. This keeps the native
 * sharp module out of request bundles and Bun's dev-time resolver.
 */
export function withSocialCards(config: NextConfig, art: Artwork) {
  return async function configure(phase: string) {
    if (phase !== PHASE_DEVELOPMENT_SERVER && phase !== PHASE_PRODUCTION_BUILD)
      return config;

    const { default: sharp } = await import('sharp');
    const directory = join(process.cwd(), 'build/social');
    await mkdir(directory, { recursive: true });

    async function prepare(
      source: string,
      name: string,
      resize: ResizeOptions,
      options: PngOptions | JpegOptions
    ) {
      const file = join(directory, name);
      const input = await readFile(source);
      const format = name.endsWith('.png') ? 'png' : 'jpeg';
      const key = digest(
        JSON.stringify([digest(input), resize, format, options, sharp.versions])
      );

      // Validate the bytes too. A partial or mixed Turbo restore is a miss.
      const marker = file + '.sha256';
      try {
        const saved = await readFile(marker, 'utf8');
        if (saved === key + ':' + digest(await readFile(file))) return;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }

      const image = await sharp(input)
        .resize(resize)
        .toFormat(format, options)
        .toBuffer();
      // A dev server may still be serving the previous image during a build.
      const temporary = file + '.' + randomUUID();
      try {
        await writeFile(temporary, image);
        await rename(temporary, file);
        await writeFile(marker, key + ':' + digest(image));
      } finally {
        await rm(temporary, { force: true });
      }
    }

    if ('mascot' in art) {
      await prepare(
        art.mascot,
        'mascot.png',
        { width: 444, height: 396, fit: 'inside', withoutEnlargement: true },
        { palette: true, quality: 96 }
      );
    } else {
      await Promise.all([
        prepare(
          art.portrait,
          'portrait.jpg',
          { width: 334, height: 372, fit: 'cover', position: 'top' },
          { quality: 92 }
        ),
        prepare(
          art.skyline,
          'skyline.jpg',
          { width: 1200, height: 400, fit: 'cover' },
          { quality: 90 }
        ),
        prepare(
          art.logo,
          'logo-og.png',
          { height: 192, withoutEnlargement: true },
          { compressionLevel: 9 }
        ),
        prepare(
          art.icon,
          'srcicon.png',
          {
            width: 128,
            height: 128,
            fit: 'contain',
            background: 'transparent',
          },
          { compressionLevel: 9 }
        ),
      ]);
    }
    return config;
  };
}
