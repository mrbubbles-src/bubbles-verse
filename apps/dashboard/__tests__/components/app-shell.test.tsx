import type { ComponentProps, ReactElement } from 'react';

import { listLocalDrafts } from '@/lib/vault/local-draft-storage';

import { ThemeProvider } from '@bubbles/theme';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import AppShell from '@/components/app-shell';

const usePathnameMock = vi.fn();
const searchParams = new URLSearchParams();
const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => usePathnameMock(),
  useSearchParams: () => searchParams,
  useRouter: () => ({
    push: pushMock,
    prefetch: vi.fn(),
  }),
}));

vi.mock('next/image', () => ({
  default: (
    props: ComponentProps<'img'> & {
      src: string;
      alt: string;
      priority?: boolean;
      unoptimized?: boolean;
    }
  ) => {
    const { alt, priority, src, unoptimized, ...imageProps } = props;

    void priority;
    void unoptimized;

    return <span data-alt={alt} data-src={src} {...imageProps} />;
  },
}));

/** Hydrate the server markup, including the early theme script and anonymous draft state. */
function renderShell(children: ReactElement) {
  const ui = (
    <LanguageProvider language="de">
      <ThemeProvider attribute="class" defaultTheme="dark">
        {children}
      </ThemeProvider>
    </LanguageProvider>
  );
  const container = document.body.appendChild(document.createElement('div'));
  container.innerHTML = renderToString(ui);
  return render(ui, { container, hydrate: true });
}

describe('AppShell', () => {
  beforeEach(() => {
    usePathnameMock.mockReturnValue('/de');
    pushMock.mockReset();
    searchParams.delete('draft');
    window.localStorage.clear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('resumes the same new post when changing language in the editor', () => {
    searchParams.set('draft', '99abc099abc099abc099abc0');
    usePathnameMock.mockReturnValue('/de/vault/entries/new');
    renderShell(
      <AppShell
        draftOwner="author"
        role="editor"
        user={{
          name: 'Editor',
          email: 'editor@example.com',
          dashboardHref: '/de',
          settingsHref: '/de/profile',
          logoutHref: '/auth/logout',
        }}>
        <div>Editor</div>
      </AppShell>
    );
    expect(
      screen.getByRole('link', { name: 'Switch to English' })
    ).toHaveAttribute(
      'href',
      '/en/vault/entries/new?draft=99abc099abc099abc099abc0'
    );
  });

  it('renders the shared sidebar navigation and owner footer menu', () => {
    renderShell(
      <AppShell
        draftOwner="author"
        role="owner"
        user={{
          name: 'Mr Bubbles',
          email: 'dashboard@mrbubbles.test',
          dashboardHref: '/',
          settingsHref: '/de/profile',
          logoutHref: '/auth/logout',
        }}>
        <div>Dashboard content</div>
      </AppShell>
    );

    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Impressum');
    expect(screen.getByRole('link', { name: 'Datenschutz' })).toHaveAttribute(
      'href',
      'https://mrbubbles-src.dev/de/datenschutz/dashboard'
    );
    expect(
      screen.getAllByRole('link', { name: 'Zentrale' }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', { name: 'Zugangsverwaltung' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Profil' })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /mr bubbles/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Dashboard content')).toBeInTheDocument();
  });

  it('keeps Vault, stored drafts and account management out of the guest shell', () => {
    window.localStorage.setItem(
      'editor-edit-draft',
      JSON.stringify({ scope: 'vault-entry:entry-123' })
    );
    renderShell(
      <AppShell
        draftOwner="author"
        role="guest_author"
        user={{
          name: 'Gastautor',
          email: 'gast@example.test',
          dashboardHref: '/',
          settingsHref: '/de/profile',
          logoutHref: '/auth/logout',
        }}>
        <div>Dashboard content</div>
      </AppShell>
    );

    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(
      document.querySelector('a[href^="/de/vault"], a[href="/de/account"]')
    ).toBeNull();
    expect(
      screen.getAllByRole('link', { name: 'Zentrale' }).length
    ).toBeGreaterThan(0);
  });

  it('collapses a sidebar section without hiding its permitted search shortcuts', async () => {
    const user = userEvent.setup();
    renderShell(
      <AppShell
        draftOwner="author"
        role="owner"
        user={{
          name: 'Author',
          email: 'author@example.test',
          dashboardHref: '/',
          settingsHref: '/de/profile',
          logoutHref: '/auth/logout',
        }}>
        <div>Home</div>
      </AppShell>
    );
    const website = screen.getByRole('button', { name: 'Website' });
    await user.click(website);
    expect(website).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{Enter}');
    expect(website).toHaveAttribute('aria-expanded', 'true');
    const bar = screen.getByRole('combobox');
    await user.type(bar, 'neues maskottchen{enter}');
    expect(pushMock).toHaveBeenCalledWith('/de/website/mascots?create=mascot');
  });

  it('submits the dashboard home search to the Vault entry list', async () => {
    const user = userEvent.setup();

    renderShell(
      <AppShell
        draftOwner="author"
        role="editor"
        user={{
          name: 'Mr Bubbles',
          email: 'dashboard@mrbubbles.test',
          dashboardHref: '/',
          settingsHref: '/de/profile',
          logoutHref: '/auth/logout',
        }}>
        <div>Dashboard content</div>
      </AppShell>
    );

    const searchInput = screen.getByRole('combobox', {
      name: 'Dashboard suchen oder erstellen',
    });

    expect(
      screen.queryByRole('link', { name: 'Zugangsverwaltung' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kategorien' })).toHaveAttribute(
      'href',
      '/de/vault/categories'
    );
    await user.type(searchInput, 'tables{enter}');

    expect(pushMock).toHaveBeenCalledWith('/de/vault/entries?query=tables');
  });

  it('renders temporary Vault draft links below Einträge from local storage', async () => {
    searchParams.set('draft', 'resume');
    usePathnameMock.mockReturnValue('/de/vault/entries/new');
    window.localStorage.setItem(
      'editor-create-draft',
      JSON.stringify({ scope: 'vault-entry:create' })
    );
    window.localStorage.setItem(
      'editor-edit-draft',
      JSON.stringify({ scope: 'vault-entry:entry-123' })
    );

    renderShell(
      <AppShell
        draftOwner="author"
        role="editor"
        user={{
          name: 'Mr Bubbles',
          email: 'dashboard@mrbubbles.test',
          dashboardHref: '/',
          settingsHref: '/de/profile',
          logoutHref: '/auth/logout',
        }}>
        <div>Draft content</div>
      </AppShell>
    );

    expect(
      await screen.findByRole('link', { name: 'Neuer Eintrag (Entwurf)' })
    ).toHaveAttribute('href', '/de/vault/entries/new?draft=resume');
    expect(
      screen.getByRole('link', { name: 'Eintrag bearbeiten (Entwurf)' })
    ).toHaveAttribute('href', '/de/vault/entries/entry-123?draft=resume');
    expect(screen.getByRole('button', { name: 'Entwürfe' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('prefers the active edit route and scopes sidebar drafts to the current account', async () => {
    usePathnameMock.mockReturnValue('/de/vault/entries/entry-999');
    window.localStorage.setItem(
      'vault-local:author:edit:entry-999',
      JSON.stringify({ updatedAt: 10, draft: { title: 'Aktiver Eintrag' } })
    );
    window.localStorage.setItem(
      'vault-local:other:edit:entry-777',
      JSON.stringify({ updatedAt: 20, draft: { title: 'Fremder Entwurf' } })
    );
    expect(listLocalDrafts('other')[0]?.title).toBe('Fremder Entwurf');
    window.localStorage.setItem(
      'editor-edit-draft',
      JSON.stringify({ scope: 'vault-entry:entry-123' })
    );

    renderShell(
      <AppShell
        draftOwner="author"
        role="editor"
        user={{
          name: 'Mr Bubbles',
          email: 'dashboard@mrbubbles.test',
          dashboardHref: '/',
          settingsHref: '/de/profile',
          logoutHref: '/auth/logout',
        }}>
        <div>Draft content</div>
      </AppShell>
    );

    expect(
      await screen.findByRole('link', { name: 'Aktiver Eintrag' })
    ).toHaveAttribute('href', '/de/vault/entries/entry-999');
    expect(document.body.innerHTML).not.toContain('Fremder Entwurf');
    expect(document.querySelector('a[href*="entry-777"]')).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Aktiver Eintrag' })
    ).toHaveAttribute('data-active', '');
    expect(
      screen.queryByRole('link', { name: 'Eintrag bearbeiten (Entwurf)' })
    ).not.toBeInTheDocument();
    expect(listLocalDrafts('author').map((item) => item.navigateHref)).toEqual([
      '/vault/entries/entry-999',
      '/vault/entries/entry-123?draft=resume',
    ]);
    expect(screen.getByRole('link', { name: 'Entwürfe' })).toHaveAttribute(
      'href',
      '/de/vault/drafts'
    );
    expect(
      document.querySelector('a[href="/de/vault/entries/entry-123"]')
    ).not.toBeInTheDocument();
  });

  it('lets editors discard the current draft from the sidebar action', async () => {
    const user = userEvent.setup();

    searchParams.set('draft', 'resume');
    usePathnameMock.mockReturnValue('/de/vault/entries/new');
    window.localStorage.setItem(
      'editor-create-draft',
      JSON.stringify({ scope: 'vault-entry:create' })
    );

    renderShell(
      <AppShell
        draftOwner="author"
        role="editor"
        user={{
          name: 'Mr Bubbles',
          email: 'dashboard@mrbubbles.test',
          dashboardHref: '/',
          settingsHref: '/de/profile',
          logoutHref: '/auth/logout',
        }}>
        <div>Draft content</div>
      </AppShell>
    );

    await user.click(
      await screen.findByRole('button', { name: 'Entwurf verwerfen' })
    );
    expect(screen.getByText('Entwurf verwerfen?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(
      screen.getByText('Wirklich endgültig verwerfen?')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ja, verwerfen' }));

    expect(window.localStorage.getItem('editor-create-draft')).toBeNull();
    expect(pushMock).toHaveBeenCalledWith('/de/vault/entries');
  });

  it('keeps the draft when the discard confirmation is cancelled', async () => {
    const user = userEvent.setup();

    searchParams.set('draft', 'resume');
    usePathnameMock.mockReturnValue('/de/vault/entries/new');
    window.localStorage.setItem(
      'editor-create-draft',
      JSON.stringify({ scope: 'vault-entry:create' })
    );

    renderShell(
      <AppShell
        draftOwner="author"
        role="editor"
        user={{
          name: 'Mr Bubbles',
          email: 'dashboard@mrbubbles.test',
          dashboardHref: '/',
          settingsHref: '/de/profile',
          logoutHref: '/auth/logout',
        }}>
        <div>Draft content</div>
      </AppShell>
    );

    await user.click(
      await screen.findByRole('button', { name: 'Entwurf verwerfen' })
    );
    expect(screen.getByText('Entwurf verwerfen?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(
      screen.getByText('Wirklich endgültig verwerfen?')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Zurück' }));

    expect(window.localStorage.getItem('editor-create-draft')).toBe(
      JSON.stringify({ scope: 'vault-entry:create' })
    );
    expect(pushMock).not.toHaveBeenCalled();
  });
});
