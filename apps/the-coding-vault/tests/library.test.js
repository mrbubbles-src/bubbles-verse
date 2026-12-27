import { expect, test } from 'bun:test';

import {
  articlePageSlug,
  libraryGroups,
  librarySections,
} from '../lib/library';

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

test('groups each public branch independently even when the parent itself is not visible', () => {
  const category = (id, name, parentId, slug, published = true) => ({
    id,
    name,
    slug: id,
    parentId,
    vaultEntries: [{ slug, title: id, published }],
  });
  const result = librarySections([
    category('react', 'React', 'ui', 'front-end/react/keys'),
    category('node', 'Node.js', 'api', 'backend/node/http'),
    category('css', 'CSS', 'ui', 'front-end/css/grid'),
    category('ui', 'Private unreleased title', null, 'front-end/hidden', false),
    category('api', 'Backend & APIs', null, 'backend/root-post'),
    category('other', 'Private category', null, 'private/draft', false),
    category('legacy', 'Legacy', 'unknown', 'old-path'),
  ]);
  expect(result.map((section) => section.name)).toEqual([
    'Front End',
    'Backend & APIs',
    '',
  ]);
  expect(result[0].groups.map((group) => group.name)).toEqual(['React', 'CSS']);
  expect(result[1].posts.map((post) => post.url)).toEqual([
    '/vault/backend/root-post',
  ]);
  expect(result[2].groups[0].posts[0].url).toBe('/vault/old-path');
  expect(JSON.stringify(result)).not.toContain('Private');
});

test('a withdrawn or draft-only child cannot keep a header or icon visible', () => {
  const empty = {
    id: 'a',
    slug: 'api',
    parentId: 'p',
    name: 'Services',
    parent: { name: 'Backend & APIs', icon: 'node' },
  };
  const entry = {
    title: 'Versioning',
    slug: 'backend/api/versioning',
    published: true,
  };
  const visible = { ...empty, vaultEntries: [entry] };
  const privateChild = {
    ...empty,
    id: 'b',
    name: 'Draft notes',
    vaultEntries: [{ ...entry, published: false }],
  };
  const branch = librarySections([privateChild, visible]);
  expect(branch).toHaveLength(1);
  expect(branch[0]).toMatchObject({
    id: 'p',
    name: 'Backend & APIs',
    icon: 'node',
  });
  expect(branch[0].groups.map((group) => group.name)).toEqual(['Services']);
  expect(librarySections([empty, privateChild])).toEqual([]);
  expect(
    librarySections([
      privateChild,
      { ...empty, vaultEntries: [{ ...entry, published: 'draft' }] },
    ])
  ).toEqual([]);
});
