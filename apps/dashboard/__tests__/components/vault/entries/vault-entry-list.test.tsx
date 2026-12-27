import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { VaultEntryList } from '@/components/vault/entries/vault-entry-list';

const routerPushMock = vi.fn();
const routerRefreshMock = vi.fn();
const fetchMock = vi.fn();

vi.stubGlobal('fetch', fetchMock);

vi.mock('next/navigation', () => ({
  usePathname: () => '/de/vault/entries',
  useRouter: () => ({
    push: routerPushMock,
    refresh: routerRefreshMock,
  }),
  useSearchParams: () => new URLSearchParams('query=React&page=2'),
}));

describe('VaultEntryList', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    routerPushMock.mockReset();
    routerRefreshMock.mockReset();
  });

  it('renders a real table with the agreed columns, tag filters and icon actions', async () => {
    render(
      <VaultEntryList
        onFilter={vi.fn()}
        entries={[
          {
            id: 'entry-1',
            title: 'React Rendering',
            slug: 'react/rendering',
            description: 'Alles rund um Rendering und Streaming.',
            status: 'published',
            categoryId: 'react-rendering',
            tags: ['React', 'HTML', 'C++', 'A&B'],
            categoryLabel: 'React / Rendering',
            updatedAt: '2026-04-18T18:00:00.000Z',
            updatedAtLabel: '18.04.2026, 18:00',
            previewHref: '/vault/preview/entry-1',
          },
        ]}
        filters={{
          query: '',
          status: 'all',
          categoryId: null,
          page: 1,
          pageSize: 20,
        }}
        pagination={{
          page: 1,
          pageSize: 20,
          totalItems: 1,
          totalPages: 1,
          showPagination: false,
          pageSizeOptions: [20, 50, 100],
        }}
      />
    );

    expect(screen.getByRole('table')).toHaveClass('vault-posts');
    expect(
      screen.getByRole('table').closest('[class*="@container/posts"]')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('columnheader', { name: 'Titel' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Tags' })
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('columnheader')
        .slice(0, 3)
        .map((cell) => cell.textContent)
    ).toEqual(['Titel', 'Status', 'Tags']);
    expect(
      screen.getByRole('link', { name: 'Nach Tag React filtern' })
    ).toHaveAttribute('href', '/de/vault/entries?tag=React');
    expect(screen.queryByText('C++')).not.toBeInTheDocument();
    const more = screen.getByRole('button', {
      name: '2 weitere Tags anzeigen',
    });
    expect(more).toHaveTextContent('+2');
    fireEvent.click(more);
    expect(
      await screen.findByRole('link', { name: 'Nach Tag C++ filtern' })
    ).toHaveAttribute('href', '/de/vault/entries?tag=C%2B%2B');
    expect(
      screen.getByRole('link', { name: 'Nach Tag A&B filtern' })
    ).toHaveAttribute('href', '/de/vault/entries?tag=A%26B');
    fireEvent.click(more);
    expect(screen.getByText('React Rendering')).toBeInTheDocument();
    const descriptionTrigger = screen.getByText(
      'Alles rund um Rendering und Streaming.'
    );

    expect(descriptionTrigger.tagName).toBe('SPAN');
    expect(screen.queryByText('React / Rendering')).not.toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('HTML')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Nur veröffentlicht' })
    ).toHaveAttribute('href', '/de/vault/entries?status=published');
    expect(screen.getByText('Veröffentlicht')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Vorschau öffnen' })
    ).toHaveAttribute('href', '/de/vault/preview/entry-1');
    expect(
      screen.getByRole('button', { name: 'Eintrag löschen' })
    ).not.toHaveAttribute('title');
  });

  it('shows classic pagination controls when multiple pages are available', () => {
    render(
      <VaultEntryList
        onFilter={vi.fn()}
        entries={[
          {
            id: 'entry-1',
            title: 'React Rendering',
            slug: 'react/rendering',
            description: 'Alles rund um Rendering und Streaming.',
            status: 'draft',
            categoryId: 'react-rendering',
            tags: ['React', 'HTML'],
            categoryLabel: 'React / Rendering',
            updatedAt: '2026-04-18T18:00:00.000Z',
            updatedAtLabel: '18.04.2026, 18:00',
            previewHref: '/vault/preview/entry-1',
          },
        ]}
        filters={{
          query: 'React',
          status: 'all',
          categoryId: null,
          page: 2,
          pageSize: 20,
        }}
        pagination={{
          page: 2,
          pageSize: 20,
          totalItems: 42,
          totalPages: 3,
          showPagination: true,
          pageSizeOptions: [20, 50, 100],
        }}
      />
    );

    expect(screen.getByText('Items pro Seite')).toBeInTheDocument();
    expect(screen.getByText('Seite 2 von 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zurück' })).toHaveAttribute(
      'href',
      '/de/vault/entries?query=React'
    );
    expect(screen.getByRole('button', { name: 'Seite 2' })).toBeDisabled();
  });

  it('uses the two-step delete confirmation flow before deleting an entry', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => null,
    });

    render(
      <VaultEntryList
        onFilter={vi.fn()}
        entries={[
          {
            id: 'entry-1',
            title: 'React Rendering',
            slug: 'react/rendering',
            description: 'Alles rund um Rendering und Streaming.',
            status: 'draft',
            categoryId: 'react-rendering',
            tags: ['React', 'HTML'],
            categoryLabel: 'React / Rendering',
            updatedAt: '2026-04-18T18:00:00.000Z',
            updatedAtLabel: '18.04.2026, 18:00',
            previewHref: null,
          },
        ]}
        filters={{
          query: 'React',
          status: 'all',
          categoryId: null,
          page: 2,
          pageSize: 20,
        }}
        pagination={{
          page: 2,
          pageSize: 20,
          totalItems: 21,
          totalPages: 2,
          showPagination: true,
          pageSizeOptions: [20, 50, 100],
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eintrag löschen' }));

    expect(screen.getByText('Eintrag löschen?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));

    expect(screen.getByText('Wirklich endgültig löschen?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ja, löschen' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/vault/entries/entry-1', {
        method: 'DELETE',
      });
    });

    expect(routerPushMock).toHaveBeenCalledWith(
      '/de/vault/entries?query=React&page=2&entry=deleted'
    );
    expect(routerRefreshMock).toHaveBeenCalled();
  });

  it('renders a custom empty state when filters return no results', () => {
    render(
      <VaultEntryList
        onFilter={vi.fn()}
        entries={[]}
        filters={{
          query: '',
          status: 'all',
          categoryId: null,
          page: 1,
          pageSize: 20,
        }}
        pagination={{
          page: 1,
          pageSize: 20,
          totalItems: 0,
          totalPages: 1,
          showPagination: false,
          pageSizeOptions: [20, 50, 100],
        }}
        emptyState="Keine Vault-Einträge passen gerade zu diesen Filtern."
      />
    );

    expect(
      screen.getByText('Keine Vault-Einträge passen gerade zu diesen Filtern.')
    ).toBeInTheDocument();
  });
});
