import type { DashboardAccessRole } from '@/lib/account/dashboard-access.shared';

import { buildDashboardHomeModel } from '@/lib/dashboard/home';

import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DashboardHome } from '@/components/home/dashboard-home';

function modelFor(role: DashboardAccessRole, showUsage = false) {
  const draft = {
    id: 'entry-1',
    title: 'Async rendering notes',
    appSlug: 'vault',
    status: 'draft' as const,
    updatedAt: '2026-04-18T08:00:00.000Z',
  };

  return buildDashboardHomeModel({
    showUsage,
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

  it.each([
    ['owner', true],
    ['owner', false],
    ['editor', true],
  ] as const)(
    'shows only permitted shortcuts on the English home for %s (usage %s)',
    (role, showUsage) => {
      render(
        <LanguageProvider language="en">
          <DashboardHome model={modelFor(role, showUsage)} />
        </LanguageProvider>
      );
      expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: /Local drafts/ })
      ).toHaveAttribute('href', '/en/vault/drafts');
      expect(screen.getAllByText('Async rendering notes')).toHaveLength(1);
      expect(document.querySelector('a[href="/en/ai-usage"]') !== null).toEqual(
        role === 'owner' && showUsage
      );
      expect(document.querySelector('a[href="/en/account"]') !== null).toEqual(
        role === 'owner'
      );
      expect(
        document.querySelector('a[href="/en/website/texts"]') !== null
      ).toEqual(role === 'owner');
      if (role === 'owner')
        expect(screen.getByText('Homepage text')).toBeInTheDocument();
    }
  );

  it('renders the flatter home work area and hides profile completion UI', () => {
    const model = modelFor('owner');
    render(<DashboardHome model={model} />);

    expect(
      screen.getByRole('heading', { name: 'Zentrale' })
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
    expect(
      screen.getByRole('link', { name: 'Veröffentlicht 4' })
    ).toHaveAttribute('href', '/de/vault/entries?status=published');
    expect(
      screen.getByRole('link', { name: /Released design review/ })
    ).toHaveTextContent('Veröffentlicht');
    expect(screen.getByText('Async rendering notes')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Maskottchen/ })).toHaveAttribute(
      'href',
      '/de/website/mascots'
    );
    expect(screen.getByRole('link', { name: /Projekte/ })).toHaveAttribute(
      'href',
      '/de/website/project-texts'
    );
    expect(screen.getByRole('link', { name: /Werdegang/ })).toHaveAttribute(
      'href',
      '/de/website/career'
    );
    expect(screen.getAllByText('Entwurf')[0]).toHaveClass(
      'bg-ctp-latte-yellow/35'
    );
  });
});

it('offers authorized shortcuts during loading without claiming the queues are empty', () => {
  const { quickActions, canManageVault } = modelFor('editor');
  render(<DashboardHome model={{ quickActions, canManageVault }} loading />);
  expect(screen.getByRole('link', { name: 'Neuer Eintrag' })).toHaveAttribute(
    'href',
    '/de/vault/entries/new'
  );
  expect(
    screen.getByRole('status', { name: 'Dashboard lädt' })
  ).toBeInTheDocument();
  expect(screen.queryByText(/keine offenen Entwürfe/)).not.toBeInTheDocument();
  expect(
    screen.queryByRole('link', { name: 'Zugangsverwaltung' })
  ).not.toBeInTheDocument();
});
