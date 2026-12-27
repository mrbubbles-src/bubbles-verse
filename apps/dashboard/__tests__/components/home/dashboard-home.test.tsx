import type { DashboardAccessRole } from '@/lib/account/dashboard-access.shared';

import { buildDashboardHomeModel } from '@/lib/dashboard/home';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DashboardHome } from '@/components/home/dashboard-home';

function modelFor(role: DashboardAccessRole) {
  const draft = {
    id: 'entry-1',
    title: 'Async rendering notes',
    appSlug: 'vault',
    status: 'draft' as const,
    updatedAt: '2026-04-18T08:00:00.000Z',
  };

  return buildDashboardHomeModel({
    identity: {
      displayName: 'Manuel Fahrenholz',
      githubUsername: 'mrbubbles-src',
      email: 'manuel.fahrenholz@mrbubbles-src.dev',
      role,
      roleLabel: 'Owner',
    },
    recentDrafts: [draft],
    recentUpdates: [
      draft,
      {
        id: 'entry-2',
        title: 'Released design review',
        appSlug: 'vault',
        status: 'published',
        updatedAt: '2026-04-18T09:00:00.000Z',
      },
    ],
    appSummaries: [
      {
        appSlug: 'vault',
        appName: 'Coding Vault',
        draftCount: 2,
        publishedCount: 4,
      },
    ],
    profileStatus: {
      slug: 'manuel-fahrenholz',
      bioComplete: true,
      avatarComplete: true,
      socialLinkCount: 2,
    },
  });
}

describe('DashboardHome', () => {
  it('offers guest authors their profile even after it is complete', () => {
    render(<DashboardHome model={modelFor('guest_author')} />);
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/de/profile',
    ]);
    expect(links[0]).toHaveAccessibleName(/Profil bearbeiten/);
    expect(screen.queryByText('Async rendering notes')).not.toBeInTheDocument();
    expect(screen.queryByText('Coding Vault')).not.toBeInTheDocument();
  });

  it('renders the flatter home work area and hides profile completion UI', () => {
    const model = modelFor('owner');
    render(<DashboardHome model={model} />);

    expect(
      screen.getByRole('heading', { name: 'Dashboard' })
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: /Neuer Eintrag/i })[0]
    ).toHaveAttribute('href', '/de/vault/entries/new');
    expect(
      screen.getByRole('heading', { name: 'Weiterarbeiten' })
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: 'Alle ansehen' })[0]
    ).toHaveAttribute('href', '/de/vault/entries?status=draft');
    expect(
      screen.getAllByRole('link', { name: 'Alle ansehen' })[1]
    ).toHaveAttribute('href', '/de/vault/entries');
    expect(
      screen.queryByText('Profil noch nicht vollständig')
    ).not.toBeInTheDocument();
    expect(screen.getByText('2').parentElement).toHaveTextContent(
      /Entwürfe\s*2/
    );
    expect(screen.getByText('4').parentElement).toHaveTextContent(
      /Veröffentlicht\s*4/
    );
    expect(screen.getAllByText('Coding Vault').length).toBeGreaterThan(1);
    expect(screen.getAllByText('Veröffentlicht').length).toBeGreaterThan(1);
    expect(screen.getAllByText('Entwurf')[0]).toHaveClass(
      'bg-ctp-latte-yellow/35'
    );
  });
});
