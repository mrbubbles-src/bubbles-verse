import process from 'node:process';

import { expect, test } from 'bun:test';

test('the Vault build exposes only a normalized Cloudinary CDN switch', async () => {
  const { default: config } = await import('../next.config.ts');
  expect(config.env.NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN).toBe(
    process.env.NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN === 'true' ? 'true' : ''
  );
});
