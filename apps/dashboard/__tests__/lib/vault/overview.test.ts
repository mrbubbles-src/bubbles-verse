import { buildVaultOverviewModel } from '@/lib/vault/overview';

import { describe, expect, it } from 'vitest';

function categories(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: 'group-' + index,
    name: 'Group ' + index,
    slug: 'group-' + index,
    sortOrder: index + 1,
    iconKey: null,
    description: '',
    parentId: index === 1 ? 'group-0' : null,
    createdAt: '2026-04-19T13:15:00Z',
    updatedAt: '2026-04-19T13:15:00Z',
  }));
}
describe('buildVaultOverviewModel', () => {
  it.each([
    [0, 'Entwürfe', 'Kategorien'],
    [1, 'Entwurf', 'Kategorie'],
    [2, 'Entwürfe', 'Kategorien'],
  ] as const)(
    'uses the correct labels for %i items',
    (count, drafts, categoryLabel) => {
      const { statusItems } = buildVaultOverviewModel({
        draftEntries: count,
        publishedEntries: 0,
        categories: categories(count),
        recentDrafts: [],
        recentUpdates: [],
      });
      expect(statusItems.map((item) => item.label)).toEqual([
        drafts,
        'Veröffentlicht',
        categoryLabel,
      ]);
    }
  );

  it('returns capped work queues, category choices for both dialogs, and a compact status line', () => {
    const draft = {
      id: 'entry-1',
      title: 'One',
      slug: 'one',
      status: 'draft' as const,
      categoryId: 'guides',
      categoryLabel: 'Guides',
      updatedAt: '2026-04-18T10:00:00.000Z',
      updatedAtLabel: '18. Apr. 2026, 10:00',
    };

    const model = buildVaultOverviewModel({
      draftEntries: 3,
      publishedEntries: 5,
      categories: categories(6),
      recentDrafts: [draft],
      recentUpdates: [
        draft,
        {
          id: 'entry-2',
          title: 'Two',
          slug: 'two',
          status: 'published',
          categoryId: 'guides',
          categoryLabel: 'Guides',
          updatedAt: '2026-04-18T10:05:00.000Z',
          updatedAtLabel: '18. Apr. 2026, 10:05',
        },
        {
          id: 'entry-3',
          title: 'Three',
          slug: 'three',
          status: 'published',
          categoryId: 'guides',
          categoryLabel: 'Guides',
          updatedAt: '2026-04-18T10:10:00.000Z',
          updatedAtLabel: '18. Apr. 2026, 10:10',
        },
        {
          id: 'entry-4',
          title: 'Four',
          slug: 'four',
          status: 'published',
          categoryId: 'guides',
          categoryLabel: 'Guides',
          updatedAt: '2026-04-18T10:15:00.000Z',
          updatedAtLabel: '18. Apr. 2026, 10:15',
        },
        {
          id: 'entry-5',
          title: 'Five',
          slug: 'five',
          status: 'published',
          categoryId: 'guides',
          categoryLabel: 'Guides',
          updatedAt: '2026-04-18T10:20:00.000Z',
          updatedAtLabel: '18. Apr. 2026, 10:20',
        },
        {
          id: 'entry-6',
          title: 'Six',
          slug: 'six',
          status: 'published',
          categoryId: 'guides',
          categoryLabel: 'Guides',
          updatedAt: '2026-04-18T10:25:00.000Z',
          updatedAtLabel: '18. Apr. 2026, 10:25',
        },
      ],
    });

    expect(model.categories).toHaveLength(6);
    expect(model.categories[1]).toMatchObject({
      name: 'Group 1',
      topLevelSlug: 'group-0',
      childSlug: 'group-1',
    });
    expect(model.suggestions.get('group-0')).toBe(3);
    expect(model.statusItems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: 'Entwürfe', value: '3' }),
        expect.objectContaining({ label: 'Veröffentlicht', value: '5' }),
        expect.objectContaining({ label: 'Kategorien', value: '6' }),
      ])
    );
    expect(model.recentDrafts).toHaveLength(1);
    expect(model.recentDrafts[0]?.id).toBe('entry-1');
    expect(model.recentUpdates).toHaveLength(5);
    expect(model.recentUpdates.at(-1)?.id).toBe('entry-5');
  });
});
