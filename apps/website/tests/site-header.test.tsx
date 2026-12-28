import type { Language, SitePage } from '@/data/languages';

import { Activity } from 'react';

import { ThemeProvider, ThemeToggle } from '@bubbles/theme';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { BackToTop } from '@/components/back-to-top';
import { ProjectBand } from '@/components/projects/project-band';
import { SiteHeader } from '@/components/site-header';
import { Sky } from '@/components/sky';
import de from '@/i18n/de.json';
import en from '@/i18n/en.json';
import Earth from '@/public/images/sky/earth.svg';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ push, prefetch: vi.fn() }),
}));

/** Mimics motion and screen-size queries for the theme provider and mobile menu. */
function mockMedia(reduceMotion = false) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduceMotion && query === '(prefers-reduced-motion: reduce)',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
}

beforeEach(() => {
  push.mockClear();
  mockMedia();
  window.history.replaceState(null, '', '/de');
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'startViewTransition');
  document.documentElement.style.removeProperty('--vt-x');
  document.documentElement.style.removeProperty('--vt-y');
  document.documentElement.style.removeProperty('--vt-radius');
  localStorage.removeItem('website-theme');
  document.documentElement.classList.remove('light', 'dark');
});

/** Mounts the navigation with the website's real theme provider and storage key. */
function renderHeader(
  language: Language = 'de',
  page: SitePage = 'home',
  available = { projects: true, mascots: true, career: true, contact: true }
) {
  const header = (
    <LanguageProvider language={language}>
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem={false}
        storageKey="website-theme">
        <SiteHeader
          language={language}
          page={page}
          labels={language === 'de' ? de.navigation : en.navigation}
          available={available}
        />
      </ThemeProvider>
    </LanguageProvider>
  );

  // The theme bootstrap script ships in the initial document before hydration.
  const container = document.body.appendChild(document.createElement('div'));
  container.innerHTML = renderToString(header);
  return render(header, { container, hydrate: true });
}

it('blends the home header over the first scroll and clears it on return', () => {
  vi.stubGlobal('scrollY', 0);
  renderHeader();
  const header = screen.getByRole('banner');
  const glass = () => header.style.getPropertyValue('--header-glass');
  expect(glass()).toBe('0');
  for (const [position, opacity] of [
    [32, '0.5'],
    [64, '1'],
    [1200, '1'],
    [16, '0.25'],
    [-5, '0'],
  ] as const) {
    vi.stubGlobal('scrollY', position);
    fireEvent.scroll(window);
    expect(glass()).toBe(opacity);
  }
});

it('starts with glass when the browser restores a scrolled page', () => {
  vi.stubGlobal('scrollY', 540);
  renderHeader('en');
  expect(
    screen.getByRole('banner').style.getPropertyValue('--header-glass')
  ).toBe('1');
});

it('keeps the normal header on legal pages without a sky', () => {
  renderHeader('de', 'privacy');
  expect(
    screen.getByRole('banner').style.getPropertyValue('--header-glass')
  ).toBe('');
});

it.each([
  ['de', 'home', '/en'],
  ['de', 'privacy', '/en/privacy'],
  ['de', 'imprint', '/en/legal-notice'],
  ['en', 'home', '/de'],
  ['en', 'privacy', '/de/datenschutz'],
  ['en', 'imprint', '/de/impressum'],
] as const)(
  'links from %s %s to the matching page at %s',
  (language, page, destination) => {
    renderHeader(language, page);
    const target = language === 'de' ? 'en' : 'de';
    const switcher = screen.getByRole('link', {
      name: target === 'de' ? 'Auf Deutsch wechseln' : 'Switch to English',
    });
    expect(switcher).toHaveAttribute('href', destination);
    expect(switcher).toHaveAttribute('hreflang', target);
    expect(switcher.querySelector('img')).toHaveAttribute(
      'src',
      typeof Earth === 'string' ? Earth : Earth.src
    );
    expect(switcher).not.toHaveAttribute('target');
  }
);

it('offers only published destinations on desktop and in the mobile menu', async () => {
  const user = userEvent.setup();
  renderHeader('de', 'home', {
    projects: false,
    mascots: false,
    career: false,
    contact: true,
  });
  const targets = (root: HTMLElement) =>
    Array.from(root.querySelectorAll('nav a'), (link) =>
      link.getAttribute('href')
    );
  expect(targets(document.body)).toEqual(['/de#kontakt']);
  await user.click(screen.getByRole('button', { name: de.navigation.open }));
  expect(targets(await screen.findByRole('dialog'))).toEqual(['/de#kontakt']);
});

it('carries links to the current story across the language switch', async () => {
  renderHeader();
  const link = screen.getByRole('link', { name: 'Switch to English' });
  window.history.replaceState(null, '', '/de#dotty');
  link.addEventListener('click', (event) => event.preventDefault());
  fireEvent.click(link);
  expect(link).toHaveAttribute(
    'href',
    new URL('/en#dotty', window.location.origin).href
  );
});

it('keeps the crew in view after scrolling to it without a menu link', () => {
  renderHeader();
  render(
    <>
      <section id="the-crew" />
      <section id="kontakt" hidden />
    </>
  );
  vi.spyOn(
    document.getElementById('the-crew')!,
    'getBoundingClientRect'
  ).mockReturnValue(new DOMRect(0, 100, 550, 630));
  vi.stubGlobal('scrollY', 1200);
  const link = screen.getByRole('link', { name: 'Switch to English' });
  link.addEventListener('click', (event) => event.preventDefault());
  fireEvent.click(link);
  expect(link).toHaveAttribute(
    'href',
    new URL('/en#the-crew', location.origin).href
  );
});

it('keeps the visible section after scrolling without a fragment and clears it back at the top', () => {
  renderHeader();
  render(
    <>
      <section id="projekte" />
      <section id="werdegang" />
      <section id="kontakt" />
    </>
  );
  vi.stubGlobal('scrollY', 1200);
  vi.stubGlobal('innerHeight', 800);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(
    3000
  );
  for (const [id, top] of [
    ['projekte', -930],
    ['werdegang', 115],
    ['kontakt', 660],
  ] as const) {
    vi.spyOn(
      document.getElementById(id)!,
      'getBoundingClientRect'
    ).mockReturnValue(new DOMRect(0, top, 400, 560));
  }
  const link = screen.getByRole('link', { name: 'Switch to English' });
  link.addEventListener('click', (event) => event.preventDefault());
  fireEvent.click(link);
  expect(link).toHaveAttribute(
    'href',
    new URL('/en#werdegang', location.origin).href
  );
  vi.stubGlobal('scrollY', 2200);
  fireEvent.click(link);
  expect(link).toHaveAttribute(
    'href',
    new URL('/en#kontakt', location.origin).href
  );
  vi.stubGlobal('scrollY', 0);
  fireEvent.click(link);
  expect(link).toHaveAttribute('href', new URL('/en', location.origin).href);
});

it('shows translated shadcn hints on keyboard focus and dismisses them with Escape', async () => {
  const user = userEvent.setup();
  renderHeader('en');
  const language = screen.getByRole('link', { name: 'Auf Deutsch wechseln' });
  const theme = screen.getByRole('button', { name: 'Switch to light mode' });
  act(() => screen.getByRole('link', { name: 'Contact' }).focus());
  await user.tab();
  expect(language).toHaveFocus();
  const hint = await screen.findByText('Auf Deutsch wechseln');
  expect(hint).toHaveAttribute('data-slot', 'tooltip-content');
  expect(hint).toHaveAttribute('lang', 'de');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(hint).not.toBeInTheDocument());
  expect(language).toHaveFocus();
  await user.tab();
  expect(theme).toHaveFocus();
  expect(await screen.findByText('Switch to light mode')).toHaveAttribute(
    'lang',
    'en'
  );
});

it('keeps native titles off the controls and reserves hints for the two header switches', () => {
  renderHeader();
  render(
    <>
      <Sky labels={de.sky} />
      <ProjectBand labels={de.projects} count={3} copies={null}>
        Projects
      </ProjectBand>
    </>
  );
  expect(document.querySelector('[title]')).toBeNull();
  const triggers = document.querySelectorAll('[data-base-ui-tooltip-trigger]');
  expect(Array.from(triggers)).toEqual([
    screen.getByRole('link', { name: 'Switch to English' }),
    screen.getByRole('button', { name: 'Helle Ansicht einschalten' }),
  ]);
  expect(
    screen.getByRole('button', { name: 'Drachen fliegen lassen' })
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Laufband anhalten' })
  ).toBeVisible();
});

it('uses the translated legal slug and keeps its fragment in the same document', () => {
  renderHeader('en', 'privacy');
  window.history.replaceState(null, '', '/en/privacy#inhalt');
  const link = screen.getByRole('link', { name: 'Auf Deutsch wechseln' });
  expect(fireEvent.click(link)).toBe(false);
  expect(push).toHaveBeenCalledExactlyOnceWith('/de/datenschutz#inhalt', {
    scroll: false,
    transitionTypes: ['language'],
  });
});

it('returns focus on Escape and closes the mobile navigation after following a link', async () => {
  const user = userEvent.setup();
  renderHeader();
  render(<section id="werdegang" tabIndex={-1} aria-label="Werdegang" />);
  const section = screen.getByRole('region', { name: 'Werdegang' });
  const menu = screen.getByRole('button', { name: 'Menü öffnen' });
  const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
  expect(within(nav).getByRole('link', { name: 'Kontakt' })).toHaveAttribute(
    'href',
    '/de#kontakt'
  );
  await user.click(menu);
  const dialog = within(screen.getByRole('dialog', { name: 'Menü' }));
  expect(menu).toHaveAttribute('aria-expanded', 'true');
  expect(dialog.getByRole('link', { name: 'Bubbles-Verse' })).toHaveAttribute(
    'href',
    '/de#bubbles-verse'
  );
  await waitFor(() =>
    expect(dialog.getByRole('button', { name: 'Menü schließen' })).toHaveFocus()
  );
  await user.tab();
  expect(dialog.getByRole('link', { name: 'Projekte' })).toHaveFocus();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(menu).toHaveFocus());
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await user.click(menu);
  await user.click(
    within(screen.getByRole('dialog')).getByRole('link', { name: 'Werdegang' })
  );
  expect(menu).toHaveAttribute('aria-expanded', 'false');
  await waitFor(() => expect(section).toHaveFocus());
});

it('uses the same moving underline in the header and the mobile menu', async () => {
  const user = userEvent.setup();
  renderHeader();
  expect(
    screen.getByRole('link', { name: 'MrBubbles – zur Startseite' })
  ).toHaveAttribute('href', '/de');

  for (const mobile of [false, true]) {
    if (mobile) {
      await user.click(screen.getByRole('button', { name: 'Menü öffnen' }));
    }
    const nav = within(
      screen.getByRole('navigation', { name: 'Hauptnavigation' })
    );
    const first = nav.getByRole('link', { name: 'Projekte' });
    const second = nav.getByRole('link', { name: 'Werdegang' });
    await user.hover(first);
    expect(first.querySelector('.moving-line')).not.toBeNull();
    await user.hover(second);
    expect(first.querySelector('.moving-line')).toBeNull();
    expect(second.querySelector('.moving-line')).not.toBeNull();
    await user.unhover(second);
    expect(second.querySelector('.moving-line')).toBeNull();
  }
});

it('reveals the theme from the switch and skips the transition with reduced motion', async () => {
  const user = userEvent.setup();
  const start = vi.fn((update: () => void) => update());
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    value: start,
  });
  renderHeader();
  await user.click(
    screen.getByRole('button', { name: 'Helle Ansicht einschalten' })
  );
  expect(start).toHaveBeenCalledOnce();
  expect(document.documentElement).toHaveClass('light');
  mockMedia(true);
  await user.click(
    screen.getByRole('button', { name: 'Dunkle Ansicht einschalten' })
  );
  expect(start).toHaveBeenCalledOnce();
  expect(document.documentElement).toHaveClass('dark');
});

it('offers a local shortcut after the first short scroll and hides it again at the top', () => {
  vi.stubGlobal('scrollY', 0);
  // Reproduce the generic rule that hid the link in the user's Chrome profile.
  render(
    <>
      <style>{'.back-to-top { display: none; }'}</style>
      <BackToTop label={de.footer.top} />
    </>
  );
  expect(
    screen.queryByRole('link', { name: 'Nach oben' })
  ).not.toBeInTheDocument();
  vi.stubGlobal('scrollY', 120);
  fireEvent.scroll(window);
  const shortcut = screen.getByRole('link', { name: 'Nach oben' });
  expect(shortcut).toBeVisible();
  expect(shortcut).toHaveAttribute('href', '#oben');
  expect(shortcut).toHaveTextContent('Nach oben');
  vi.stubGlobal('scrollY', 0);
  fireEvent.scroll(window);
  expect(
    screen.queryByRole('link', { name: 'Nach oben' })
  ).not.toBeInTheDocument();
});

it('starts at night and remembers a switch to daytime across visits', async () => {
  const user = userEvent.setup();
  const header = renderHeader();
  expect(screen.getByRole('banner')).toHaveAttribute('data-hydrated', 'true');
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

it('keeps the most recent palette when an inactive language becomes visible again', async () => {
  const languageLayouts = (active: Language) =>
    (['de', 'en'] as const).map((language) => (
      <Activity
        key={language}
        mode={active === language ? 'visible' : 'hidden'}>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          storageKey="website-theme">
          <ThemeToggle language={language} />
        </ThemeProvider>
      </Activity>
    ));
  const { rerender } = render(languageLayouts('de'));
  const user = userEvent.setup();
  await user.click(
    screen.getByRole('button', { name: 'Helle Ansicht einschalten' })
  );
  rerender(languageLayouts('en'));
  expect(document.documentElement).toHaveClass('light');
  await user.click(
    screen.getByRole('button', { name: 'Switch to dark theme' })
  );
  rerender(languageLayouts('de'));
  expect(document.documentElement).toHaveClass('dark');
  expect(localStorage.getItem('website-theme')).toBe('dark');
});
