import { expect, test } from 'bun:test';

import { articleCopy, home, library, vaultMetadata } from '../lib/social';

test('a missing or unpublished entry contributes no article data', () => {
  expect(articleCopy(null)).toBeNull();
  expect(articleCopy({ title: 'Draft' })).toBeNull();
  expect(articleCopy({ title: 'Draft', published: false })).toBeNull();
});

test('only the public title and description are part of an article preview', () => {
  const entry = {
    title: 'Grüße',
    description: 'Eine Notiz.',
    published: true,
    content: 'Private renderer details',
    author: { email: 'hidden' },
  };
  const copy = articleCopy(entry);
  expect(copy).toEqual({ title: entry.title, description: entry.description });
  const data = vaultMetadata(copy, ['basics', 'größen']);
  expect(data.openGraph.type).toBe('article');
  expect(data.openGraph.images[0].url).toBe(
    '/api/og/de/vault/basics/gr%C3%B6%C3%9Fen'
  );
  expect(data.twitter.images).toEqual(data.openGraph.images);
});

test('the Vault home and its library share separate generic images', () => {
  expect(vaultMetadata(home).openGraph.images[0].url).toBe('/api/og/de');
  expect(vaultMetadata(library, []).openGraph.images[0].url).toBe(
    '/api/og/de/vault'
  );
});

test('article copy is authored content even when it matches a translation key', () => {
  const entry = {
    published: true,
    title: 'Alle Beiträge',
    description: 'Verwaltung',
  };
  const data = vaultMetadata(
    articleCopy(entry, 'en'),
    ['react', 'basics'],
    'en'
  );
  expect(data.openGraph.locale).toBe('en_GB');
  expect(data.openGraph.title).toBe('Alle Beiträge · The Coding Vault');
  expect(data.openGraph.description).toBe('Verwaltung');
  expect(data.openGraph.images[0].url).toBe('/api/og/en/vault/react/basics');
  expect(data.alternates.languages.de).toBe('/de/vault/react/basics');
  expect(articleCopy({ ...entry, description: '   ' }, 'en').description).toBe(
    'A post in The Coding Vault.'
  );
  expect(articleCopy({ ...entry, published: false }, 'en')).toBeNull();
});
