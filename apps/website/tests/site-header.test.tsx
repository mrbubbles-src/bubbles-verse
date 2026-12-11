import { ThemeProvider } from '@bubbles/theme';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { SiteHeader } from '@/components/site-header';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.removeItem('website-theme');
  document.documentElement.classList.remove('light', 'dark');
});

/** Mounts the navigation with the website's real theme provider and storage key. */
function renderHeader() {
  return render(
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      storageKey="website-theme">
      <SiteHeader />
    </ThemeProvider>
  );
}

it('returns focus on Escape and closes the mobile navigation after following a link', async () => {
  const user = userEvent.setup();
  renderHeader();
  const menu = screen.getByRole('button', { name: 'Menü öffnen' });
  const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
  expect(screen.getByRole('link', { name: 'Kontakt' })).toHaveAttribute(
    'href',
    '/#kontakt'
  );
  expect(menu).toHaveAttribute('aria-controls', nav.id);
  await user.click(menu);
  expect(menu).toHaveAttribute('aria-expanded', 'true');
  await user.tab();
  expect(screen.getByRole('link', { name: 'Projekte' })).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(menu).toHaveFocus();
  expect(nav).toHaveAttribute('data-open', 'false');
  await user.click(menu);
  await user.click(screen.getByRole('link', { name: 'Werdegang' }));
  expect(menu).toHaveAttribute('aria-expanded', 'false');
});

it('starts at night and remembers a switch to daytime across visits', async () => {
  const user = userEvent.setup();
  const header = renderHeader();
  expect(document.documentElement).toHaveClass('dark');
  await user.click(
    screen.getByRole('button', { name: 'Helle Ansicht einschalten' })
  );
  expect(localStorage.getItem('website-theme')).toBe('light');
  header.unmount();
  renderHeader();
  expect(document.documentElement).toHaveClass('light');
  await user.click(
    screen.getByRole('button', { name: 'Dunkle Ansicht einschalten' })
  );
  expect(document.documentElement).toHaveClass('dark');
});
