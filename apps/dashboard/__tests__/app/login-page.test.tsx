import { DASHBOARD_LOGIN_ATTEMPT_STORAGE_KEY } from '@/lib/auth/login-feedback';

import { ThemeProvider } from '@bubbles/theme';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import LoginPage from '@/app/[lang]/login/page';

const signInWithOAuthMock = vi.fn();
const getPublicDashboardEnvMock = vi.fn();
const toastErrorMock = vi.fn<(message: string) => void>();
const replaceStateMock =
  vi.fn<
    (data: string | null, unused: string, url?: string | URL | null) => void
  >();

vi.mock('next/navigation', () => ({
  usePathname: () => '/de/login',
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/lib/env', () => ({
  getPublicDashboardEnv: () => getPublicDashboardEnvMock(),
}));

vi.mock('@/lib/supabase/client', () => ({
  createDashboardBrowserSupabaseClient: () => ({
    auth: {
      signInWithOAuth: signInWithOAuthMock,
    },
  }),
}));

vi.mock('@bubbles/ui/lib/sonner', () => ({
  toast: {
    error: (message: string) => toastErrorMock(message),
  },
}));

function LoginInLayout() {
  return (
    <LanguageProvider language="de">
      <ThemeProvider attribute="class" defaultTheme="dark">
        <LoginPage />
      </ThemeProvider>
    </LanguageProvider>
  );
}

/** The theme provider includes a script in the initial document. */
function hydrateLogin() {
  const ui = <LoginInLayout />;
  const container = document.body.appendChild(document.createElement('div'));
  container.innerHTML = renderToString(ui);
  return render(ui, { container, hydrate: true });
}

describe('LoginPage', () => {
  beforeEach(() => {
    signInWithOAuthMock.mockReset();
    getPublicDashboardEnvMock.mockReset();
    toastErrorMock.mockReset();
    replaceStateMock.mockReset();
    getPublicDashboardEnvMock.mockReturnValue({
      NEXT_PUBLIC_APP_URL: 'http://dashboard.mrbubbles.test:3004',
    });
    signInWithOAuthMock.mockResolvedValue({ error: null });
    window.localStorage.clear();
    window.history.replaceState({}, '', '/login');
    vi.spyOn(window.history, 'replaceState').mockImplementation(
      replaceStateMock
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not expose a return fragment in server markup', () => {
    window.location.hash = '#error=access_denied&error_description=private';
    const html = renderToString(<LoginInLayout />);
    expect(html).toContain('Mit GitHub anmelden');
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('private');
  });

  it('opens the app menu without submitting the GitHub login form', async () => {
    hydrateLogin();
    fireEvent.click(screen.getByRole('button', { name: 'App wechseln' }));
    expect(
      await screen.findByRole('menu', { name: 'App wechseln' })
    ).toBeVisible();
    const links = screen.getAllByRole('menuitem', { current: false });
    expect(links).toHaveLength(4);
    for (const link of links) expect(link).toHaveAttribute('target', '_blank');
    const dashboard = screen.getByRole('menuitem', {
      current: true,
      name: /Dashboard/,
    });
    expect(dashboard).toHaveAttribute('aria-disabled', 'true');
    expect(dashboard).not.toHaveAttribute('href');
    fireEvent.click(dashboard);
    expect(signInWithOAuthMock).not.toHaveBeenCalled();
    expect(
      window.localStorage.getItem(DASHBOARD_LOGIN_ATTEMPT_STORAGE_KEY)
    ).toBeNull();
  });

  it('starts GitHub OAuth with the configured dashboard redirect', async () => {
    hydrateLogin();

    fireEvent.click(
      screen.getByRole('button', { name: /mit github anmelden/i })
    );

    await waitFor(() => {
      expect(signInWithOAuthMock).toHaveBeenCalledWith({
        provider: 'github',
        options: {
          redirectTo: 'http://dashboard.mrbubbles.test:3004/auth/callback',
        },
      });
    });

    expect(
      window.localStorage.getItem(DASHBOARD_LOGIN_ATTEMPT_STORAGE_KEY)
    ).toBe('true');
  });

  it('clears a failed OAuth attempt and only exposes a neutral error', async () => {
    signInWithOAuthMock.mockResolvedValueOnce({
      error: { message: 'provider detail' },
    });
    hydrateLogin();
    fireEvent.click(
      screen.getByRole('button', { name: /mit github anmelden/i })
    );
    const message = await screen.findByRole('alert');
    expect(message).toHaveTextContent(
      'Die GitHub-Anmeldung konnte nicht gestartet werden.'
    );
    expect(message).not.toHaveTextContent('provider detail');
    expect(
      window.localStorage.getItem(DASHBOARD_LOGIN_ATTEMPT_STORAGE_KEY)
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: /mit github anmelden/i })
    ).toBeEnabled();
  });

  it('can start the provider if the optional toast marker is blocked', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    hydrateLogin();
    fireEvent.click(
      screen.getByRole('button', { name: /mit github anmelden/i })
    );
    await waitFor(() => expect(signInWithOAuthMock).toHaveBeenCalledOnce());
    expect(
      await screen.findByRole('button', { name: /Weiterleitung/i })
    ).toBeDisabled();
  });

  it('resets the pending state when the login bootstrap throws', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    getPublicDashboardEnvMock.mockImplementation(() => {
      throw new Error('missing env');
    });

    hydrateLogin();

    fireEvent.click(
      screen.getByRole('button', { name: /mit github anmelden/i })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /mit github anmelden/i })
      ).toBeEnabled();
    });

    expect(
      window.localStorage.getItem(DASHBOARD_LOGIN_ATTEMPT_STORAGE_KEY)
    ).toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalled();
    expect(toastErrorMock).toHaveBeenCalledWith(
      'Die GitHub-Anmeldung konnte nicht gestartet werden.'
    );

    consoleErrorSpy.mockRestore();
  });

  it('shows a neutral unauthorized message from the OAuth hash fragment', async () => {
    window.localStorage.setItem(DASHBOARD_LOGIN_ATTEMPT_STORAGE_KEY, 'true');
    window.location.hash =
      '#error=access_denied&error_description=GitHub-Konto+nicht+erlaubt.&sb=';

    hydrateLogin();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Dieser User ist nicht autorisiert, das Dashboard zu betreten. Wenn du denkst, das ist ein Fehler, melde dich bitte beim Admin.'
    );
    expect(toastErrorMock).toHaveBeenCalledWith(
      'Dieser User ist nicht autorisiert, das Dashboard zu betreten. Wenn du denkst, das ist ein Fehler, melde dich bitte beim Admin.'
    );
    expect(replaceStateMock).toHaveBeenCalledWith(null, '', '/login');
    expect(
      window.localStorage.getItem(DASHBOARD_LOGIN_ATTEMPT_STORAGE_KEY)
    ).toBeNull();
  });
});
