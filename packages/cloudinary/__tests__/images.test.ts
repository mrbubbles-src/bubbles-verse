import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { maxImageBytes, readImage, uploadCover } from '../src/images';

const request = (content: BlobPart, type = 'image/png', extra = false) => {
  const data = new FormData();
  data.set('image', new File([content], 'personal-name.png', { type }));
  if (extra) data.set('folder', 'prod');
  return new Request('https://test.invalid/upload', {
    method: 'POST',
    body: data,
  });
};
async function image() {
  return new Uint8Array(
    await sharp({
      create: { width: 60, height: 40, channels: 3, background: '#643798' },
    })
      .withExif({ IFD0: { Copyright: 'test' } })
      .png()
      .toBuffer()
  );
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe('raster uploads', () => {
  it('decodes an image without the original name or metadata', async () => {
    const clean = await readImage(request(await image()));
    expect(clean.name).toBe('cover.webp');
    const info = await sharp(await clean.arrayBuffer()).metadata();
    expect(info).toMatchObject({ width: 60, height: 40, format: 'webp' });
    expect(info.exif).toBeUndefined();
  });
  it('rejects spoofed, malformed, oversized or ambiguous requests', async () => {
    for (const [req, status] of [
      [request('<svg/>'), 415],
      [request(await image(), 'image/jpeg'), 415],
      [request(new Uint8Array([0xff, 0xd8, 0xff, 0x33]), 'image/jpeg'), 415],
      [request(new Uint8Array(maxImageBytes + 80000)), 413],
      [request(await image(), 'image/png', true), 400],
      [
        new Request('https://test.invalid', { method: 'POST', body: 'abc' }),
        415,
      ],
    ] as const)
      await expect(readImage(req)).rejects.toMatchObject({ status });
  });
  it('sends one non-overwriting upload to the fixed destination', async () => {
    vi.stubEnv('CLOUDINARY_API_SECRET', 'test-only');
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', 'demo');
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_API_KEY', 'demo');
    const upload = vi.fn(async (_url: string, init: RequestInit) => {
      const data = init.body as FormData;
      expect(data.get('folder')).toBe('development/website/projects');
      expect(data.get('overwrite')).toBe('false');
      expect(data.get('public_id')).toMatch(/^[a-f0-9-]{36}$/);
      return Response.json({
        height: 40,
        width: 60,
        original_filename: 'cover',
        public_id: data.get('folder') + '/' + String(data.get('public_id')),
        secure_url: 'https://demo.invalid/cover.webp',
      });
    });
    vi.stubGlobal('fetch', upload);
    await expect(
      uploadCover(request(await image()), 'development/website/projects')
    ).resolves.toEqual({
      url: 'https://demo.invalid/cover.webp',
      height: 40,
      width: 60,
    });
    await expect(
      uploadCover(request(await image()), '../production')
    ).rejects.toThrow();
    expect(upload).toHaveBeenCalledTimes(1);
  });
});
