import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { CategoryManager } from '@/components/vault/categories/category-manager';
import { CategoryTreeList } from '@/components/vault/categories/category-tree-list';

vi.mock('@/app/[lang]/(dashboard)/vault/categories/actions', () => ({
  createVaultCategoryAction: async () => undefined,
  updateVaultCategoryAction: async () => undefined,
  deleteVaultCategoryAction: async () => undefined,
}));

describe('CategoryTreeList', () => {
  it('renders flat management rows with hierarchy labels and actions', () => {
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

  it('only reads parent options in an open dialog and restores the original values on cancel', async () => {
    const user = userEvent.setup();
    const read = vi.fn(() => 'b');
    render(
      <CategoryManager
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
