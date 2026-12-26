import { expect, test } from 'bun:test';

import { articlePageSlug, libraryGroups } from '../lib/library';

test('preserves public titles and order while omitting drafts, invalid links and empty categories', () => {
  const entry = {
    title: 'Deutsch & English',
    slug: 'CSS/Größen & Maße',
    published: true,
  };
  const draft = { ...entry, slug: 'draft', published: false };
  const groups = libraryGroups([
    { id: '1', name: 'Empty' },
    { id: '2', name: 'Private', vaultEntries: [draft] },
    {
      id: '3',
      name: 'CSS',
      vaultEntries: [
        entry,
        draft,
        ...['', '..', './test', 'a//b', 'a/../b', 'too-long'.repeat(31)].map(
          (slug) => ({ ...entry, slug })
        ),
        { ...entry, title: 'Basics', slug: 'css/basics' },
      ],
    },
  ]);
  expect(groups).toEqual([
    {
      id: '3',
      name: 'CSS',
      posts: [
        {
          url: '/vault/CSS/Gr%C3%B6%C3%9Fen%20%26%20Ma%C3%9Fe',
          title: entry.title,
        },
        { url: '/vault/css/basics', title: 'Basics' },
      ],
    },
  ]);
});

test('decodes each page segment once and never turns encoded separators into a nested lookup', () => {
  expect(articlePageSlug(['css', 'Gr%C3%B6%C3%9Fen%20%26%20Ma%C3%9Fe'])).toBe(
    'css/Größen & Maße'
  );
  expect(articlePageSlug(['css', '100%25'])).toBe('css/100%');
  expect(articlePageSlug(['literal%2520path'])).toBe('literal%20path');
  expect(articlePageSlug(['plain', 'a+b'])).toBe('plain/a+b');
  for (const segment of ['%GG', '%2E%2E', 'a%2Fb', '.', '']) {
    expect(articlePageSlug(['css', segment])).toBeNull();
  }
});
