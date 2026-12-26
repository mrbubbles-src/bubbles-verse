import {
  buildVaultCategoryTree,
  canAppendCategoryChild,
  canReparentCategory,
  filterVaultCategoryTree,
  getVaultCategoryOrder,
  getVaultCategoryTreeSummary,
} from '@/lib/vault/category-tree';

import { describe, expect, it } from 'vitest';

describe('canAppendCategoryChild', () => {
  it('allows a child under a top-level category but rejects a third level', () => {
    expect(canAppendCategoryChild({ parentDepth: 0 })).toBe(true);
    expect(canAppendCategoryChild({ parentDepth: 1 })).toBe(false);
  });

  it('keeps categories sorted while nesting one child level below parents', () => {
    const tree = buildVaultCategoryTree([
      {
        id: 'parent-b',
        name: 'B',
        slug: 'b',
        description: '',
        parentId: null,
        sortOrder: 2,
        createdAt: '2026-04-18T00:00:00.000Z',
        updatedAt: '2026-04-18T00:00:00.000Z',
        entryCount: 0,
      },
      {
        id: 'child-a',
        name: 'A child',
        slug: 'a-child',
        description: '',
        parentId: 'parent-a',
        sortOrder: 0,
        createdAt: '2026-04-18T00:00:00.000Z',
        updatedAt: '2026-04-18T00:00:00.000Z',
        entryCount: 0,
      },
      {
        id: 'parent-a',
        name: 'A',
        slug: 'a',
        description: '',
        parentId: null,
        sortOrder: 1,
        createdAt: '2026-04-18T00:00:00.000Z',
        updatedAt: '2026-04-18T00:00:00.000Z',
        entryCount: 0,
      },
    ]);

    expect(tree.map((entry) => entry.name)).toEqual(['A', 'B']);
    expect(tree[0]?.children[0]?.name).toBe('A child');
    const order = getVaultCategoryOrder(tree);
    expect(order.positions.get('parent-b')).toBe(2);
    expect(order.positions.get('child-a')).toBe(1);
    expect(order.suggestions.get(null)).toBe(3);
    expect(order.suggestions.get('parent-a')).toBe(2);
    expect(getVaultCategoryOrder([]).suggestions.get(null)).toBe(1);
    expect(
      getVaultCategoryOrder([{ ...tree[0]!, sortOrder: 999 }]).suggestions.get(
        null
      )
    ).toBe(999);
  });

  it('does not allow moving a category with children below another parent', () => {
    expect(
      canReparentCategory({
        nextParentDepth: 0,
        hasChildren: true,
      })
    ).toBe(false);
  });

  it('counts top-level and child categories for the status line', () => {
    const tree = buildVaultCategoryTree([
      {
        id: 'parent-a',
        name: 'A',
        slug: 'a',
        description: '',
        parentId: null,
        sortOrder: 1,
        createdAt: '2026-04-18T00:00:00.000Z',
        updatedAt: '2026-04-18T00:00:00.000Z',
        entryCount: 0,
      },
      {
        id: 'child-a',
        name: 'A child',
        slug: 'a-child',
        description: '',
        parentId: 'parent-a',
        sortOrder: 0,
        createdAt: '2026-04-18T00:00:00.000Z',
        updatedAt: '2026-04-18T00:00:00.000Z',
        entryCount: 0,
      },
    ]);

    expect(getVaultCategoryTreeSummary(tree)).toEqual({
      total: 2,
      topLevel: 1,
      child: 1,
    });
  });

  it('keeps parent context when filtering down to matching child categories', () => {
    const tree = buildVaultCategoryTree([
      {
        id: 'parent-a',
        name: 'React',
        slug: 'react',
        description: '',
        parentId: null,
        sortOrder: 1,
        createdAt: '2026-04-18T00:00:00.000Z',
        updatedAt: '2026-04-18T00:00:00.000Z',
        entryCount: 0,
      },
      {
        id: 'child-a',
        name: 'Server Actions',
        slug: 'server-actions',
        description: 'Mutationen mit Server Actions',
        parentId: 'parent-a',
        sortOrder: 0,
        createdAt: '2026-04-18T00:00:00.000Z',
        updatedAt: '2026-04-18T00:00:00.000Z',
        entryCount: 0,
      },
    ]);

    expect(
      filterVaultCategoryTree(tree, {
        query: 'server',
        level: 'children',
      })
    ).toMatchObject([
      {
        name: 'React',
        children: [{ name: 'Server Actions' }],
      },
    ]);
  });
});
