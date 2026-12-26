import { catalog, metadataFor } from '@/lib/social';

import { expect, it } from 'vitest';

import { GET } from '@/app/[lang]/index.md/route';

it.each(['de', 'en'] as const)(
  'guides teachers to each %s tool without using request data',
  async (lang) => {
    const path = '/' + lang + '/index.md';
    expect(metadataFor('', lang).alternates.types?.['text/markdown']).toBe(
      path
    );
    expect(metadataFor('students', lang).alternates.types).toBeUndefined();
    const response = await GET(
      new Request('https://test.example' + path + '?student=Unlisted'),
      { params: Promise.resolve({ lang }) }
    );
    const doc = await response.text();
    for (const [key, tool] of Object.entries(catalog[lang])) {
      expect(doc).toContain(tool.description);
      expect(doc).toContain('/' + lang + (key ? '/' + key : '') + ')');
    }
    expect(doc).not.toMatch(/Unlisted|test\.example/);
  }
);
