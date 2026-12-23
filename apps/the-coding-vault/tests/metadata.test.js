import { expect, test } from 'bun:test';

import { getVaultMetadataBase } from '../lib/metadata';

test('keeps only the configured site origin in metadata', () => {
  expect(
    getVaultMetadataBase('https://vault.example.test:3001/path?q=1#test').href
  ).toBe('https://vault.example.test:3001/');
});
test('uses the established Vault origin for unsupported settings', () => {
  for (const value of [
    '',
    'not a URL',
    'file:///etc/',
    'https://user@vault.example.test/',
  ]) {
    expect(getVaultMetadataBase(value).href).toBe(
      'https://thecodingvault.mrbubbles-src.dev/'
    );
  }
});
