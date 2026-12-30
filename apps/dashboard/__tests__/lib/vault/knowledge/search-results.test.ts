import type { SearchPage } from '@/lib/vault/knowledge/retrieval';

import { knowledgeFailure } from '@/lib/vault/knowledge/responses';
import { pageResult } from '@/lib/vault/knowledge/retrieval';

import { randomUUID } from 'node:crypto';

import { describe, expect, it } from 'vitest';

const spaceId = randomUUID();
const privateScope = {
  target_id: spaceId,
  member_id: randomUUID(),
  key_id: randomUUID(),
  rights: ['read'],
};
const privateTarget = { kind: 'internal', spaceId } as const;
const publicTarget = { kind: 'public' } as const;
const publicScope = {
  user_id: randomUUID(),
  key_id: randomUUID(),
  rights: ['read'],
};
const article = {
  itemId: randomUUID(),
  revisionId: randomUUID(),
  title: 'Guide',
  description: 'Summary',
  tags: ['query'],
  categoryId: randomUUID(),
  categoryName: 'Guide',
  parentName: null,
  relevance: 0.65,
};
const published = {
  ...article,
  itemId: 'live',
  revisionId: 'a'.repeat(64),
  articleType: 'knowledge_article',
  slug: 'guides/live',
};
const directory = {
  categoryId: article.categoryId,
  name: 'Guide',
  parentName: null,
  parentId: null,
};
const selected = {
  mode: 'articles',
  limit: 1,
  target: privateTarget,
  query: 'Guide',
} as const;
const publicSearch = { ...selected, target: publicTarget };
const internalPage = { scope: privateScope, rows: [article] };
const publicPage = { scope: publicScope, rows: [published] };

async function expectClosed(run: () => unknown) {
  const error = await Promise.resolve()
    .then(run)
    .then(
      () => null,
      (err: unknown) => err
    );
  expect(error).toBeInstanceOf(Error);
  const response = knowledgeFailure(error);
  expect(response.status).toBe(503);
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  expect(await response.json()).toStrictEqual({ error: 'unavailable' });
}

describe('Vault search output boundaries', () => {
  it('keeps scope, actor and lookahead data out of the result', () => {
    const next = { ...article, itemId: randomUUID(), title: 'Later article' };
    const page = pageResult(selected, {
      scope: privateScope,
      rows: [article, next],
    });
    expect(page).toStrictEqual({
      results: [article],
      nextCursor: expect.stringMatching(/^1\.[a-f0-9]{64}$/),
    });
    expect(pageResult(publicSearch, publicPage)).toStrictEqual({
      results: [published],
      nextCursor: null,
    });
  });
  it.each([
    'credentialId',
    'markdown',
    'sources',
    'bodyTerms',
    'member_id',
    'editorContent',
    'spaceId',
  ])(
    'rejects an unexpected %s field even on the lookahead row',
    async (field) => {
      await expectClosed(() =>
        pageResult(selected, {
          scope: privateScope,
          rows: [article, { ...article, [field]: 'hidden' }],
        })
      );
      await expectClosed(() =>
        pageResult(publicSearch, {
          scope: publicScope,
          rows: [{ ...published, [field]: 'hidden' }],
        })
      );
    }
  );
  it('rejects mismatched audiences, target IDs and page sizes', async () => {
    await expectClosed(() => pageResult(publicSearch, internalPage));
    await expectClosed(() => pageResult(selected, publicPage));
    await expectClosed(() =>
      pageResult(selected, {
        ...internalPage,
        scope: { ...privateScope, target_id: randomUUID() },
      })
    );
    await expectClosed(() =>
      pageResult(selected, {
        ...internalPage,
        rows: [article, article, article],
      })
    );
  });
  it('keeps readable and writable category discovery separate', async () => {
    const page = { scope: privateScope, rows: [directory] };
    expect(
      pageResult({ ...selected, mode: 'categories' }, page).results
    ).toStrictEqual([directory]);
    await expectClosed(() =>
      pageResult({ ...selected, mode: 'targets' }, page)
    );
    await expectClosed(() =>
      pageResult(
        { ...publicSearch, mode: 'categories' },
        {
          scope: privateScope,
          rows: [directory],
        }
      )
    );
  });
  it('checks space discovery against the returned scope and accepts an empty directory', async () => {
    const spaces = { limit: 1, mode: 'spaces' } as const;
    expect(pageResult(spaces, { scope: null, rows: [] }).results).toStrictEqual(
      []
    );
    const row = {
      spaceId,
      name: 'Guide',
      canRead: true,
      canSuggest: false,
      canRelease: false,
    };
    await expectClosed(() => pageResult(spaces, { scope: null, rows: [row] }));
    await expectClosed(() =>
      pageResult(spaces, {
        scope: [privateScope],
        rows: [{ ...row, key_id: randomUUID() }],
      })
    );
  });
  it.each(['hidden', 'constructor', '__proto__'])(
    'does not echo unexpected database errors (%s)',
    async (error) => {
      await expectClosed(() =>
        pageResult(selected, { error } as unknown as SearchPage)
      );
    }
  );
});
