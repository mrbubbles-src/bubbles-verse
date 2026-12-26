import { expect, test } from 'bun:test';

import { GET } from '../app/[lang]/index.md/route';
import { home, library, vaultMetadata } from '../lib/social';

for (const lang of ['de', 'en']) {
  test('links the ' + lang + ' guide to the public library only', async () => {
    const path = '/' + lang + '/index.md';
    expect(
      vaultMetadata(home, undefined, lang).alternates.types['text/markdown']
    ).toBe(path);
    expect(vaultMetadata(library, [], lang).alternates.types).toBeUndefined();
    const res = await GET(
      new Request('https://test.example' + path + '?slug=Unlisted'),
      { params: Promise.resolve({ lang }) }
    );
    const text = await res.text();
    expect(text).toContain(
      lang === 'de' ? 'Originalsprache' : 'original language'
    );
    expect(text).toContain('/' + lang + '/vault)');
    expect(text).not.toMatch(/Unlisted|test\.example|\/admin|\/vault\//);
  });
}
