import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { VaultEntryWorkspace } from '@/components/vault/entries/vault-entry-workspace';

const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/de/vault/entries',
  useSearchParams: () => new URLSearchParams(),
}));

const model = {
  notice: 'Development',
  summary: { totalEntries: 0, draftEntries: 0, publishedEntries: 0 },
  pagination: {
    page: 1,
    totalPages: 1,
    totalItems: 0,
    pageSize: 20 as const,
    pageSizeOptions: [20, 50, 100] as const,
    showPagination: false,
  },
  entries: [],
};

const categories = [
  {
    id: 'child',
    name: 'Git',
    label: 'Tools / Git',
    topLevelSlug: 'tools',
    childSlug: 'git',
  },
  {
    id: 'one',
    name: 'Tools',
    label: 'Tools',
    topLevelSlug: 'tools',
    childSlug: null,
  },
];

describe('Vault filters', () => {
  it('debounces typing, keeps focus and cancels pending input on clear', () => {
    vi.useFakeTimers();
    replace.mockClear();
    try {
      render(
        <VaultEntryWorkspace
          {...model}
          categories={categories}
          filters={{
            pageSize: 50,
            page: 2,
            status: 'draft',
            query: '',
            categoryId: null,
          }}
        />
      );
      const input = screen.getByRole('textbox', { name: 'Suche' });
      input.focus();
      for (const value of ['R', 'Re', 'React']) {
        fireEvent.change(input, { target: { value } });
        act(() => {
          vi.advanceTimersByTime(110);
        });
      }
      expect(replace).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(160);
      });
      expect(replace).toHaveBeenCalledExactlyOnceWith(
        '/de/vault/entries?query=React&status=draft&pageSize=50',
        { scroll: false }
      );
      expect(input).toHaveFocus();
      fireEvent.change(input, { target: { value: 'remove' } });
      fireEvent.click(screen.getByRole('button', { name: 'Suche löschen' }));
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(input).toHaveValue('');
      expect(input).toHaveFocus();
      expect(replace).toHaveBeenCalledTimes(2);
      expect(replace).toHaveBeenLastCalledWith(
        '/de/vault/entries?status=draft&pageSize=50',
        { scroll: false }
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('removes just one filter and falls back to the parent when a subcategory is cleared', async () => {
    const user = userEvent.setup();
    render(
      <VaultEntryWorkspace
        {...model}
        categories={categories}
        filters={{
          pageSize: 20,
          page: 2,
          status: 'published',
          query: 'test',
          categoryId: 'child',
          tags: ['C++', 'A&B'],
        }}
      />
    );
    for (const [label, expected] of [
      ['C++', 'query=test&status=published&categoryId=child&tag=A%26B'],
      ['Git', 'query=test&status=published&categoryId=one&tag=A%26B'],
      ['Tools', 'query=test&status=published&tag=A%26B'],
      ['Nur veröffentlicht', 'query=test&tag=A%26B'],
    ] as const) {
      await user.click(
        screen.getByRole('button', { name: `Filter ${label} entfernen` })
      );
      expect(replace).toHaveBeenLastCalledWith(
        '/de/vault/entries?' + expected,
        { scroll: false }
      );
    }
  });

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
      <VaultEntryWorkspace
        {...model}
        categories={categories}
        filters={filters}
      />
    );
    const status = screen.getByRole('combobox', { name: 'Status' });
    expect(status).toHaveTextContent('Nur Entwürfe');
    expect(
      screen.getByRole('combobox', { name: 'Oberkategorie' })
    ).toHaveTextContent('Tools');
    await user.click(status);
    await user.click(
      await screen.findByRole('option', { name: 'Nur veröffentlicht' })
    );
    expect(status).toHaveTextContent('Nur veröffentlicht');
    expect(replace).toHaveBeenLastCalledWith(
      '/de/vault/entries?query=test&status=published&categoryId=one',
      { scroll: false }
    );
    await user.click(screen.getByRole('combobox', { name: 'Unterkategorie' }));
    await user.click(await screen.findByRole('option', { name: 'Git' }));
    expect(replace).toHaveBeenLastCalledWith(
      '/de/vault/entries?query=test&status=published&categoryId=child',
      { scroll: false }
    );
    expect(
      new FormData(container.querySelector('form') ?? undefined).get('status')
    ).toBe('published');
    rerender(
      <VaultEntryWorkspace
        {...model}
        categories={categories}
        filters={{ ...filters, query: '', status: 'all', categoryId: null }}
      />
    );
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent(
      'Alle Status'
    );
    expect(
      screen.getByRole('combobox', { name: 'Oberkategorie' })
    ).toHaveTextContent('Alle');
    expect(
      screen.getByRole('combobox', { name: 'Unterkategorie' })
    ).toBeDisabled();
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
