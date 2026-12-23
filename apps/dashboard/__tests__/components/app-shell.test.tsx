import type { ComponentProps, ReactElement } from 'react';

import { ThemeProvider } from '@bubbles/theme';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import AppShell from '@/components/app-shell';

const usePathnameMock = vi.fn();
const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => usePathnameMock(),
  useRouter: () => ({
    push: pushMock,
  }),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: ComponentProps<'a'> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: (
    props: ComponentProps<'img'> & {
      src: string;
      alt: string;
      priority?: boolean;
    }
  ) => {
    const { alt, priority, src, ...imageProps } = props;

    void priority;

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
    window.localStorage.clear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('resumes the same new post when changing language in the editor', () => {
    usePathnameMock.mockReturnValue('/de/vault/entries/new');
    renderShell(
      <AppShell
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
    const links = screen.getAllByRole('link', { name: 'Switch to English' });
    for (const link of links)
      expect(link).toHaveAttribute(
        'href',
        '/en/vault/entries/new?draft=resume'
      );
  });

  it('renders the shared sidebar navigation and owner footer menu', () => {
    renderShell(
      <AppShell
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
      screen.getAllByRole('link', { name: 'Dashboard' }).length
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
    expect(
      document.querySelector('a[href^="/de/vault"], a[href="/de/account"]')
    ).toBeNull();
    expect(
      screen.getAllByRole('link', { name: 'Dashboard' }).length
    ).toBeGreaterThan(0);
  });

  it('submits the dashboard home search to the Vault entry list', async () => {
    const user = userEvent.setup();

    renderShell(
      <AppShell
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

    const searchInput = screen.getByRole('searchbox', {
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
    ).toHaveAttribute('href', '/de/vault/entries/entry-123');
    expect(screen.getByRole('button', { name: 'Entwürfe' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('prefers the active edit route over an older stored edit draft', async () => {
    usePathnameMock.mockReturnValue('/de/vault/entries/entry-999');
    window.localStorage.setItem(
      'editor-edit-draft',
      JSON.stringify({ scope: 'vault-entry:entry-123' })
    );

    renderShell(
      <AppShell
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
      screen.getByRole('link', { name: 'Eintrag bearbeiten (Entwurf)' })
    ).toHaveAttribute('href', '/de/vault/entries/entry-999');
    expect(
      document.querySelector('a[href="/de/vault/entries/entry-123"]')
    ).not.toBeInTheDocument();
  });

  it('lets editors discard the current draft from the sidebar action', async () => {
    const user = userEvent.setup();

    usePathnameMock.mockReturnValue('/de/vault/entries/new');
    window.localStorage.setItem(
      'editor-create-draft',
      JSON.stringify({ scope: 'vault-entry:create' })
    );

    renderShell(
      <AppShell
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

    usePathnameMock.mockReturnValue('/de/vault/entries/new');
    window.localStorage.setItem(
      'editor-create-draft',
      JSON.stringify({ scope: 'vault-entry:create' })
    );

    renderShell(
      <AppShell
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
