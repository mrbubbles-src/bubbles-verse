import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { VaultEntryFilters } from '@/components/vault/entries/vault-entry-filters';

const categories = [
  {
    id: 'one',
    name: 'Tools',
    label: 'Tools',
    topLevelSlug: 'tools',
    childSlug: null,
  },
];

describe('Vault filters', () => {
  it('reflects URL changes in the visible labels and submitted values', async () => {
    const user = userEvent.setup();
    const filters = {
      pageSize: 20,
      page: 2,
      status: 'draft',
      query: 'test',
      categoryId: 'one',
    } as const;
    const { rerender, container } = render(
      <VaultEntryFilters categories={categories} filters={filters} />
    );
    const status = screen.getByRole('combobox', { name: 'Status' });
    expect(status).toHaveTextContent('Nur Entwürfe');
    expect(
      screen.getByRole('combobox', { name: 'Kategorie' })
    ).toHaveTextContent('Tools');
    await user.click(status);
    await user.click(
      await screen.findByRole('option', { name: 'Nur veröffentlicht' })
    );
    expect(status).toHaveTextContent('Nur veröffentlicht');
    expect(
      new FormData(container.querySelector('form') ?? undefined).get('status')
    ).toBe('published');
    rerender(
      <VaultEntryFilters
        categories={categories}
        filters={{ ...filters, query: '', status: 'all', categoryId: null }}
      />
    );
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent(
      'Alle Status'
    );
    expect(
      screen.getByRole('combobox', { name: 'Kategorie' })
    ).toHaveTextContent('Alle Kategorien');
    expect(screen.getByRole('textbox', { name: 'Suche' })).toHaveValue('');
    expect(
      Object.fromEntries(
        new FormData(container.querySelector('form') ?? undefined)
      )
    ).toEqual({
      status: 'all',
      query: '',
      categoryId: 'all',
      page: '1',
      pageSize: '20',
    });
  });
});
