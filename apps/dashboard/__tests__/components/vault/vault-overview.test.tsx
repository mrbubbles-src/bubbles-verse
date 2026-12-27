import { buildVaultOverviewModel } from '@/lib/vault/overview';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { VaultOverview } from '@/components/vault/vault-overview';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe('VaultOverview', () => {
  it('renders the flatter Vault work area with tabs and compact actions', async () => {
    const user = userEvent.setup();
    const draft = {
      id: 'entry-1',
      title: 'Editor hints',
      slug: 'editor-hints',
      status: 'draft' as const,
      categoryId: 'guides',
      categoryLabel: 'Guides',
      updatedAt: '2026-04-18T09:40:00.000Z',
      updatedAtLabel: '18. Apr. 2026, 09:40',
    };

    const model = buildVaultOverviewModel({
      draftEntries: 1,
      publishedEntries: 3,
      categories: ['Basics', 'HTML', 'CSS'].map((name, index) => ({
        id: name,
        name,
        slug: name.toLowerCase(),
        sortOrder: index + 1,
        iconKey: null,
        parentId: index ? 'Basics' : null,
        description: '',
        createdAt: '2026-04-19T13:15:00Z',
        updatedAt: '2026-04-19T13:15:00Z',
      })),
      recentDrafts: [draft],
      recentUpdates: [draft],
    });

    render(<VaultOverview notice="Development" model={model} />);

    expect(
      screen.getByRole('heading', { name: 'Weiterschreiben' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: 'Offene Entwürfe' })
    ).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('Entwurf')).toBeInTheDocument();
    expect(screen.getByText('Kategorien')).toBeInTheDocument();
    expect(screen.getByText('veröffentlicht')).toBeInTheDocument();
    expect(screen.getByText('Editor hints')).toBeInTheDocument();
    expect(screen.getByText('Guides')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Neuer Eintrag' }));
    expect(
      await screen.findByRole('dialog', { name: 'Neuer Eintrag' })
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Editor öffnen' })
    ).toBeDisabled();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Neue Kategorie' }));
    expect(
      await screen.findByRole('dialog', { name: 'Neue Kategorie' })
    ).toBeVisible();
  });
});
