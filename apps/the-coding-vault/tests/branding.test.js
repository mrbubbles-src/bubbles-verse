import { readFileSync } from 'node:fs';

import { expect, test } from 'bun:test';

/** Reads PNG dimensions directly from the first IHDR chunk. */
function dimensions(path) {
  const png = readFileSync(new URL('../' + path, import.meta.url));
  expect(png.toString('ascii', 1, 4)).toBe('PNG');
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

test('uses a landscape wordmark and square icon exports for Vaulty', () => {
  const [width, height] = dimensions('public/images/homelogo.png');
  expect(width / height).toBeCloseTo(182 / 70);
  expect(dimensions('app/apple-icon.png')).toEqual([180, 180]);
  const manifest = JSON.parse(
    readFileSync(new URL('../app/manifest.json', import.meta.url), 'utf8')
  );
  for (const { src, sizes } of manifest.icons) {
    expect(dimensions('public' + src).join('x')).toBe(sizes);
  }
});
