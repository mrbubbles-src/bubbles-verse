import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { CategoryManager } from '@/components/vault/categories/category-manager';
import { CategoryTreeList } from '@/components/vault/categories/category-tree-list';

const saveOrder = vi.hoisted(() => vi.fn());
vi.mock('@/app/[lang]/(dashboard)/vault/categories/actions', () => ({
  saveCategoryOrderAction: saveOrder,
  createVaultCategoryAction: async () => undefined,
  updateVaultCategoryAction: async () => undefined,
  deleteVaultCategoryAction: async () => undefined,
}));

describe('CategoryTreeList', () => {
  it('pairs parent groups with their subcategories and actions', () => {
    render(
      <CategoryTreeList
        parentOptions={[{ id: 'root', name: 'React' }]}
        categories={[
          {
            id: 'root',
            name: 'React',
            slug: 'react',
            description: 'Alles rund um React.',
            parentId: null,
            sortOrder: 0,
            createdAt: '2026-04-18T00:00:00.000Z',
            updatedAt: '2026-04-18T00:00:00.000Z',
            entryCount: 1,
            depth: 0,
            children: [
              {
                id: 'child',
                name: 'Server Actions',
                slug: 'server-actions',
                description: 'Mutationen mit Server Actions.',
                parentId: 'root',
                sortOrder: 1,
                createdAt: '2026-04-18T00:00:00.000Z',
                updatedAt: '2026-04-18T00:00:00.000Z',
                entryCount: 0,
                depth: 1,
                children: [],
              },
            ],
          },
        ]}
      />
    );

    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('Server Actions')).toBeInTheDocument();
    expect(screen.getByText('Oberkategorie')).toBeInTheDocument();
    expect(screen.getByText('Unterkategorie in React')).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Kategorie bearbeiten' })
    ).toHaveLength(2);
    expect(
      screen.getAllByRole('button', { name: 'Kategorie bearbeiten' })[0]
    ).not.toHaveAttribute('title');
    screen
      .getAllByRole('button', { name: 'Unterkategorie anlegen' })
      .forEach((button) => {
        expect(button).not.toHaveAttribute('title');
      });
    screen
      .getAllByRole('button', { name: 'Kategorie löschen' })
      .forEach((button) => {
        expect(button).not.toHaveAttribute('title');
      });
  });

  it('allows collapsing one top-level category group', () => {
    render(
      <CategoryTreeList
        parentOptions={[{ id: 'root', name: 'React' }]}
        categories={[
          {
            id: 'root',
            name: 'React',
            slug: 'react',
            description: 'Alles rund um React.',
            parentId: null,
            sortOrder: 0,
            createdAt: '2026-04-18T00:00:00.000Z',
            updatedAt: '2026-04-18T00:00:00.000Z',
            entryCount: 1,
            depth: 0,
            children: [
              {
                id: 'child',
                name: 'Server Actions',
                slug: 'server-actions',
                description: 'Mutationen mit Server Actions.',
                parentId: 'root',
                sortOrder: 1,
                createdAt: '2026-04-18T00:00:00.000Z',
                updatedAt: '2026-04-18T00:00:00.000Z',
                entryCount: 0,
                depth: 1,
                children: [],
              },
            ],
          },
        ]}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'React einklappen' }));

    expect(screen.queryByText('Server Actions')).not.toBeInTheDocument();
  });

  it('renders the custom empty state when no categories match', () => {
    render(
      <CategoryTreeList
        parentOptions={[]}
        categories={[]}
        emptyState="Keine Kategorien passen gerade zu dieser Suche oder diesem Filter."
      />
    );

    expect(
      screen.getByText(
        'Keine Kategorien passen gerade zu dieser Suche oder diesem Filter.'
      )
    ).toBeInTheDocument();
  });
});

describe('CategoryManager', () => {
  const first = {
    id: 'a',
    name: 'Alpine',
    slug: 'alpine',
    description: '',
    parentId: null,
    sortOrder: -1,
    createdAt: '',
    updatedAt: '',
    entryCount: 0,
    depth: 0,
    children: [],
  };
  const last = {
    ...first,
    id: 'b',
    name: 'Zinc',
    sortOrder: 6,
    children: [
      {
        ...first,
        id: 'c',
        name: 'Gold',
        parentId: 'b',
        depth: 1,
        sortOrder: 12,
      },
    ],
  };

  it('keeps the level filter controlled while switching and clearing it', async () => {
    const user = userEvent.setup();
    const errors = vi.spyOn(console, 'error');
    try {
      render(
        <CategoryManager
          notice="Development"
          categories={[first, last]}
          parentOptions={[first, last]}
        />
      );
      const levels = screen.getByRole('combobox', { name: 'Filter' });
      for (const [label, expected] of [
        ['Nur Oberkategorien', ['Alpine', 'Zinc']],
        ['Nur Unterkategorien', ['Zinc', 'Gold']],
        ['Alle Ebenen', ['Alpine', 'Zinc', 'Gold']],
      ] as const) {
        await user.click(levels);
        await user.click(await screen.findByRole('option', { name: label }));
        expect(levels).toHaveTextContent(label);
        expect(
          screen.getAllByRole('heading', { name: /Alpine|Zinc|Gold/ })
        ).toHaveLength(expected.length);
        for (const name of expected)
          expect(screen.getByText(name)).toBeVisible();
      }
      expect(errors).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
    }
  });

  it('arranges complete sibling lists from a filtered view and keeps unsaved changes on conflict', async () => {
    const user = userEvent.setup();
    saveOrder.mockReset().mockResolvedValue('stale');
    const child = last.children[0]!;
    const second = { ...child, id: 'd', name: 'Silver', sortOrder: 23 };
    render(
      <CategoryManager
        notice="Development"
        categories={[first, { ...last, children: [child, second] }]}
        parentOptions={[first, last]}
      />
    );
    const button = (name: string) => screen.getByRole('button', { name });
    await user.type(screen.getByLabelText('Suche'), 'Zinc');
    await user.click(button('Anordnen'));
    expect(button('Reihenfolge speichern')).toBeDisabled();
    fireEvent.keyDown(button('Zinc verschieben'), { key: 'Home' });
    await user.click(screen.getByRole('combobox', { name: 'Liste' }));
    await user.click(
      await screen.findByRole('option', { name: 'Unterkategorien von Zinc' })
    );
    await user.click(button('Silver nach oben'));
    expect(saveOrder).not.toHaveBeenCalled();
    await user.click(button('Reihenfolge speichern'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Die Liste wurde inzwischen geändert'
    );
    expect(saveOrder).toHaveBeenCalledExactlyOnceWith([
      {
        parentId: null,
        entries: [
          { id: 'b', sortOrder: 6, updatedAt: '' },
          { id: 'a', sortOrder: -1, updatedAt: '' },
        ],
      },
      {
        parentId: 'b',
        entries: [
          { id: 'd', sortOrder: 23, updatedAt: '' },
          { id: 'c', sortOrder: 12, updatedAt: '' },
        ],
      },
    ]);
    await waitFor(() => expect(button('Abbrechen')).toBeEnabled());
    expect(button('Silver nach oben')).toBeDisabled();
    await user.click(button('Abbrechen'));
    expect(screen.getByLabelText('Suche')).toHaveValue('Zinc');
    expect(saveOrder).toHaveBeenCalledTimes(1);
  });

  it('moves a final child to an empty group, previews link changes and can undo the move', async () => {
    const user = userEvent.setup();
    const child = { ...last.children[0]!, entryCount: 2 };
    saveOrder.mockReset().mockResolvedValue('path-conflict');
    render(
      <CategoryManager
        notice="Development"
        categories={[first, { ...last, children: [child] }]}
        parentOptions={[first, last]}
      />
    );
    const button = (name: string) => screen.getByRole('button', { name });
    await user.click(button('Anordnen'));
    await user.click(screen.getByRole('combobox', { name: 'Liste' }));
    await user.click(
      await screen.findByRole('option', { name: 'Unterkategorien von Zinc' })
    );
    await user.click(button('Gold nach Alpine verschieben'));
    expect(screen.getByText(/Zinc → Alpine/)).toHaveTextContent('2 Beiträge');
    expect(screen.getByText(/Bisherige Links/)).toBeInTheDocument();
    expect(saveOrder).not.toHaveBeenCalled();
    await user.click(button('Reihenfolge speichern'));
    expect(saveOrder).toHaveBeenCalledExactlyOnceWith([
      {
        parentId: 'a',
        entries: [
          { id: 'c', sortOrder: 12, updatedAt: '', sourceParentId: 'b' },
        ],
      },
      { parentId: 'b', entries: [] },
    ]);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Es wurde nichts geändert'
    );
    await waitFor(() =>
      expect(button('Gold nach Zinc verschieben')).toBeEnabled()
    );
    await user.click(button('Gold nach Zinc verschieben'));
    expect(button('Reihenfolge speichern')).toBeDisabled();
    expect(screen.queryByText(/Bisherige Links/)).toBeNull();
    expect(saveOrder).toHaveBeenCalledTimes(1);
  });

  it('offers icons on the parent and lets the description toggle the group without touching actions', async () => {
    const user = userEvent.setup();
    render(
      <CategoryManager
        notice="Development"
        categories={[
          first,
          { ...last, description: 'Beispieltext', iconKey: 'node' },
        ]}
        parentOptions={[first, last]}
      />
    );
    const label = screen.getByText('Beispieltext');
    await user.click(label);
    expect(
      screen.getByRole('button', { name: 'Zinc ausklappen' })
    ).toHaveAttribute('aria-expanded', 'false');
    await user.click(label);
    const edit = () =>
      screen.getAllByRole('button', { name: 'Kategorie bearbeiten' });
    await user.click(edit()[1]!);
    let dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByRole('combobox', { name: 'Symbol' })).toHaveTextContent(
      'Node.js'
    );
    await user.keyboard('{Escape}');
    await user.click(edit()[2]!);
    dialog = within(await screen.findByRole('dialog'));
    expect(dialog.queryByRole('combobox', { name: 'Symbol' })).toBeNull();
    expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Gold');
    await user.keyboard('{Escape}');
    expect(
      screen.getByRole('button', { name: 'Zinc einklappen' })
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('only reads parent options in an open dialog and restores the original values on cancel', async () => {
    const user = userEvent.setup();
    const read = vi.fn(() => 'b');
    render(
      <CategoryManager
        notice="Development"
        categories={[first, last]}
        parentOptions={[
          first,
          {
            get id() {
              return read();
            },
            name: 'Zinc',
          },
        ]}
      />
    );
    expect(read).not.toHaveBeenCalled();
    const edit = screen.getAllByRole('button', {
      name: 'Kategorie bearbeiten',
    })[0]!;
    await user.click(edit);
    const dialog = within(await screen.findByRole('dialog'));
    expect(read).toHaveBeenCalled();
    expect(dialog.getByRole('spinbutton')).toHaveValue(-1);
    const input = dialog.getByRole('textbox', { name: 'Name' });
    await user.clear(input);
    await user.type(input, 'Private');
    await user.keyboard('{Escape}');
    await user.click(edit);
    expect(
      within(await screen.findByRole('dialog')).getByRole('textbox', {
        name: 'Name',
      })
    ).toHaveValue('Alpine');
  });

  it('keeps positions across filters, starts each group at one and suggests the next sort value', async () => {
    const user = userEvent.setup();
    render(
      <CategoryManager
        notice="Development"
        categories={[first, last]}
        parentOptions={[first, last]}
      />
    );
    expect(screen.getAllByText('Platz 1')).toHaveLength(2);
    expect(
      screen.getAllByRole('button', { name: 'Unterkategorie anlegen' })
    ).toHaveLength(2);
    await user.type(screen.getByLabelText('Suche'), 'Zinc');
    expect(screen.getByText('Platz 2')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Unterkategorie anlegen' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('spinbutton')).toHaveValue(13);
    expect(dialog.querySelector('input[name="parentId"]')).toHaveValue('b');
    expect(within(dialog).queryByRole('combobox')).toBeNull();
  });
});
