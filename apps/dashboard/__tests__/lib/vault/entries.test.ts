import {
  getVaultEntries,
  getVaultEntryInitialData,
  getVaultEntryPreviewHref,
  listVaultEntryCategoryOptions,
  normalizeVaultEntryListPageSize,
  parseCreateVaultEntryRequest,
  parseUpdateVaultEntryRequest,
  parseVaultEntryListFilters,
} from '@/lib/vault/entries';
import { buildVaultEntriesHref } from '@/lib/vault/entry-links';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const listVaultCategoriesMock = vi.fn();
const dbSelectMock = vi.fn();
const dbFromMock = vi.fn();
const dbInnerJoinMock = vi.fn();
const dbWhereMock = vi.fn();
const dbLimitMock = vi.fn();
const dbOrderByMock = vi.fn();

vi.mock('@/lib/vault/categories', () => ({
  listVaultCategories: () => listVaultCategoriesMock(),
}));

vi.mock('@bubbles/database-access/environment', () => ({
  applicationStage: () => 'development',
}));
vi.mock('@/drizzle/db', () => ({
  db: {
    transaction: (run: (tx: unknown) => unknown) =>
      run({
        execute: vi.fn(),
        select: (...args: unknown[]) => dbSelectMock(...args),
      }),
  },
}));

describe('vault entry helpers', () => {
  beforeEach(() => {
    listVaultCategoriesMock.mockReset();
    dbSelectMock.mockReset();
    dbFromMock.mockReset();
    dbInnerJoinMock.mockReset();
    dbWhereMock.mockReset();
    dbLimitMock.mockReset();
    dbOrderByMock.mockReset();
  });

  it('flattens top-level and child categories into editor options', async () => {
    listVaultCategoriesMock.mockResolvedValue([
      {
        id: 'root',
        name: 'React',
        slug: 'react',
        description: '',
        parentId: null,
        sortOrder: 0,
        createdAt: '2026-04-18T00:00:00.000Z',
        updatedAt: '2026-04-18T00:00:00.000Z',
      },
      {
        id: 'child',
        name: 'Server Actions',
        slug: 'server-actions',
        description: '',
        parentId: 'root',
        sortOrder: 1,
        createdAt: '2026-04-18T00:00:00.000Z',
        updatedAt: '2026-04-18T00:00:00.000Z',
      },
    ]);

    await expect(listVaultEntryCategoryOptions()).resolves.toEqual([
      {
        id: 'root',
        label: 'React',
        name: 'React',
        topLevelSlug: 'react',
        childSlug: null,
      },
      {
        id: 'child',
        label: 'React / Server Actions',
        name: 'Server Actions',
        topLevelSlug: 'react',
        childSlug: 'server-actions',
      },
    ]);
  });

  it('validates a create-entry payload from the markdown editor route', () => {
    const parsedPayload = parseCreateVaultEntryRequest({
      title: 'React Rendering',
      slug: 'react/rendering',
      description: 'Alles rund um Rendering.',
      tags: ['react', 'rendering', 'react'],
      status: 'published',
      editorContent: {
        blocks: [
          {
            id: 'intro',
            type: 'header',
            data: {
              level: 1,
              text: 'React Rendering',
            },
          },
        ],
      },
      serializedContent: '# React Rendering',
      primaryCategoryId: 'category-id',
    });

    expect(parsedPayload.success).toBe(true);

    if (!parsedPayload.success) {
      throw new Error('Expected create-entry payload to parse.');
    }

    expect(parsedPayload.data.tags).toEqual(['react', 'rendering']);
    expect(parsedPayload.data).not.toHaveProperty('serializedContent');
  });

  it('validates an update-entry payload from the markdown editor route', () => {
    const parsedPayload = parseUpdateVaultEntryRequest({
      title: 'React Rendering',
      slug: 'react/rendering',
      description: 'Alles rund um Rendering.',
      tags: ['react'],
      status: 'unpublished',
      editorContent: {
        blocks: [],
      },
      serializedContent: '# React Rendering',
      primaryCategoryId: 'category-id',
    });

    expect(parsedPayload.success).toBe(true);
  });

  it('preserves each distinct tag through paging and skips invalid filters', () => {
    const filters = parseVaultEntryListFilters({
      tag: [' C++ ', 'A&B', 'a&b', '', '%', 'x'.repeat(61), 'bad\0tag'],
      pageSize: '50',
    });
    expect(filters.tags).toEqual(['C++', 'A&B', '%']);
    const href = buildVaultEntriesHref(filters, { page: 2 });
    const params = new URL(href, 'http://localhost').searchParams;
    expect(params.getAll('tag')).toEqual(filters.tags);
    expect(params.get('page')).toBe('2');
    expect(params.get('pageSize')).toBe('50');
    expect(parseVaultEntryListFilters({ tag: ' CSS ' }).tags).toEqual(['CSS']);
    const tags = Array.from({ length: 21 }, (_, n) => 'tag-' + n);
    expect(parseVaultEntryListFilters({ tag: tags }).tags).toEqual(
      tags.slice(0, 20)
    );
  });

  it('normalizes URL filters for the vault entry list page', () => {
    expect(
      parseVaultEntryListFilters({
        query: ['  React  '],
        status: 'published',
        categoryId: 'category-id',
      })
    ).toEqual({
      query: 'React',
      status: 'published',
      categoryId: 'category-id',
      page: 1,
      pageSize: 20,
    });

    expect(
      parseVaultEntryListFilters({
        status: 'bogus',
        categoryId: 'all',
        page: '4',
        pageSize: '50',
      })
    ).toEqual({
      query: '',
      status: 'all',
      categoryId: null,
      page: 4,
      pageSize: 50,
    });
  });

  it('normalizes unsupported page sizes back to the default table size', () => {
    expect(normalizeVaultEntryListPageSize('100')).toBe(100);
    expect(normalizeVaultEntryListPageSize('13')).toBe(20);
  });

  it('only builds a public preview URL when a Vault app URL is configured', () => {
    const previousVaultAppUrl = process.env.NEXT_PUBLIC_VAULT_APP_URL;
    const previousCodingVaultAppUrl =
      process.env.NEXT_PUBLIC_CODING_VAULT_APP_URL;

    process.env.NEXT_PUBLIC_VAULT_APP_URL = '';
    process.env.NEXT_PUBLIC_CODING_VAULT_APP_URL = '';

    expect(getVaultEntryPreviewHref('react/rendering')).toBeNull();

    process.env.NEXT_PUBLIC_VAULT_APP_URL = 'https://vault.example/';

    expect(getVaultEntryPreviewHref('react/rendering')).toBe(
      'https://vault.example/vault/react/rendering'
    );

    process.env.NEXT_PUBLIC_VAULT_APP_URL = previousVaultAppUrl;
    process.env.NEXT_PUBLIC_CODING_VAULT_APP_URL = previousCodingVaultAppUrl;
  });

  it('passes normalized where clauses into the vault entry list query', async () => {
    const expectedUpdatedAtLabel = new Intl.DateTimeFormat('de-DE', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date('2026-04-18T18:00:00.000Z'));
    const queryRows = [
      {
        id: 'entry-id',
        title: 'React Rendering',
        slug: 'react/rendering',
        description: '',
        status: 'published',
        updatedAt: '2026-04-18T18:00:00.000Z',
        categoryId: 'category-id',
        categoryName: 'React / Rendering',
      },
    ];
    const limitMock = vi.fn().mockResolvedValue(queryRows);
    const orderByMock = vi.fn().mockReturnValue({
      limit: limitMock,
    });
    const whereMock = vi.fn().mockReturnValue({
      orderBy: orderByMock,
    });
    const secondInnerJoinMock = vi.fn().mockReturnValue({
      where: whereMock,
    });
    const firstInnerJoinMock = vi.fn().mockReturnValue({
      innerJoin: secondInnerJoinMock,
    });

    dbSelectMock.mockReturnValue({
      from: dbFromMock.mockReturnValue({
        innerJoin: firstInnerJoinMock,
      }),
    });

    await expect(
      getVaultEntries({
        query: 'React',
        status: 'published',
        categoryId: 'category-id',
        page: 1,
        pageSize: 20,
      })
    ).resolves.toEqual([
      {
        id: 'entry-id',
        title: 'React Rendering',
        slug: 'react/rendering',
        description: '',
        status: 'published',
        categoryId: 'category-id',
        categoryLabel: 'React / Rendering',
        tags: [],
        updatedAt: '2026-04-18T18:00:00.000Z',
        updatedAtLabel: expectedUpdatedAtLabel,
        previewHref: '/vault/preview/entry-id',
      },
    ]);

    expect(whereMock).toHaveBeenCalledTimes(1);
    expect(limitMock).toHaveBeenCalledWith(20);
  });

  it('loads one vault entry with category and tag metadata for edit mode', async () => {
    dbSelectMock
      .mockReturnValueOnce({
        from: dbFromMock.mockReturnValueOnce({
          innerJoin: dbInnerJoinMock.mockReturnValueOnce({
            where: dbWhereMock.mockReturnValueOnce({
              limit: dbLimitMock.mockResolvedValueOnce([
                {
                  id: 'entry-id',
                  title: 'React Rendering',
                  slug: 'react/rendering',
                  description: 'Alles rund um Rendering.',
                  status: 'published',
                  editorContent: {
                    blocks: [],
                  },
                  primaryCategoryId: 'category-id',
                },
              ]),
            }),
          }),
        }),
      })
      .mockReturnValueOnce({
        from: dbFromMock.mockReturnValueOnce({
          where: dbWhereMock.mockReturnValueOnce({
            orderBy: dbOrderByMock.mockResolvedValueOnce([
              {
                tag: 'react',
              },
              {
                tag: 'rendering',
              },
            ]),
          }),
        }),
      });

    await expect(getVaultEntryInitialData('entry-id')).resolves.toEqual({
      id: 'entry-id',
      title: 'React Rendering',
      slug: 'react/rendering',
      description: 'Alles rund um Rendering.',
      tags: ['react', 'rendering'],
      status: 'published',
      primaryCategoryId: 'category-id',
      editorContent: {
        blocks: [],
      },
    });
  });
});
