import { expect, test } from 'bun:test';

import { submissionOptions } from '../lib/submission-options';

const categories = [
  { id: 'empty', name: 'Empty' },
  { id: 'draft', name: 'Drafts', vaultEntries: [{ id: 'secret', order: 19 }] },
  {
    id: 'articles',
    name: 'Articles',
    slug: 'internal-slug',
    vaultEntries: [
      { published: true, order: 2, title: 'Visible' },
      { published: false, order: 20, title: 'Hidden' },
      { published: true, order: 1 },
    ],
  },
];

test('guest editor options disclose only published category choices and order', () => {
  expect(submissionOptions(categories, 'GUEST', 20)).toEqual({
    allowImageUpload: false,
    maxOrder: 2,
    categories: [{ id: 'articles', name: 'Articles' }],
  });
});

test('legacy staff can select empty categories without transferring entries', () => {
  for (const role of ['MODERATOR', 'SUPERADMIN']) {
    expect(submissionOptions(categories, role, 20)).toEqual({
      allowImageUpload: true,
      maxOrder: 20,
      categories: categories.map(({ id, name }) => ({ id, name })),
    });
  }
});
