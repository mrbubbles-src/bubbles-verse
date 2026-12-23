import type { NextConfig } from 'next';

import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} from 'next/constants.js';

type Artwork =
  | { mascot: string }
  | { portrait: string; skyline: string; logo: string; icon: string };

/**
 * Prepare local images once before Next compiles the routes. This also keeps
 * the native sharp module out of request bundles and Bun's dev-time resolver.
 */
export function withSocialCards(config: NextConfig, art: Artwork) {
  return async function configure(phase: string) {
    if (phase !== PHASE_DEVELOPMENT_SERVER && phase !== PHASE_PRODUCTION_BUILD)
      return config;

    const { default: sharp } = await import('sharp');
    const directory = join(process.cwd(), 'build/social');
    await mkdir(directory, { recursive: true });

    if ('mascot' in art) {
      await sharp(art.mascot)
        .resize({
          width: 444,
          height: 396,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .png({ palette: true, quality: 96 })
        .toFile(join(directory, 'mascot.png'));
    } else {
      await Promise.all([
        sharp(art.portrait)
          .resize(334, 372, { fit: 'cover', position: 'top' })
          .jpeg({ quality: 92 })
          .toFile(join(directory, 'portrait.jpg')),
        sharp(art.skyline)
          .resize(1200, 400, { fit: 'cover' })
          .jpeg({ quality: 90 })
          .toFile(join(directory, 'skyline.jpg')),
        sharp(art.logo)
          .resize({ height: 192, withoutEnlargement: true })
          .png({ compressionLevel: 9 })
          .toFile(join(directory, 'logo-og.png')),
        sharp(art.icon)
          .resize(128, 128, { fit: 'contain', background: 'transparent' })
          .png({ compressionLevel: 9 })
          .toFile(join(directory, 'srcicon.png')),
      ]);
    }
    return config;
  };
}
