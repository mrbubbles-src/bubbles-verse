import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

import { AppSwitcher } from '../src/components/app-switcher';
import { LanguageProvider } from '../src/components/language-provider';

afterEach(() => {
  vi.unstubAllEnvs();
  history.replaceState(null, '', '/');
});

it('enables the same trigger once the menu can handle clicks', async () => {
  const ui = (
    <LanguageProvider language="de">
      <AppSwitcher current="teacherbuddy" />
    </LanguageProvider>
  );
  const container = document.createElement('div');
  container.innerHTML = renderToString(ui);
  document.body.appendChild(container);
  const trigger = within(container).getByRole('button', {
    name: 'App wechseln',
  });
  expect(trigger).toBeDisabled();

  render(ui, { container, hydrate: true });
  expect(screen.getByRole('button', { name: 'App wechseln' })).toBe(trigger);
  expect(trigger).toBeEnabled();
  await userEvent.setup().click(trigger);
  expect(await screen.findByRole('menu')).toBeVisible();
});

it.each([
  ['teacherbuddy', 'TeacherBuddy'],
  ['the-coding-vault', 'The Coding Vault'],
  ['it-counts', 'It Counts'],
  ['dashboard', 'Dashboard'],
] as const)(
  'shows %s in its usual place without a link',
  async (current, name) => {
    const user = userEvent.setup();
    render(
      <LanguageProvider language="en">
        <AppSwitcher current={current} />
      </LanguageProvider>
    );

    expect(document.querySelector('img')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Switch apps' }));
    const menu = await screen.findByRole('menu');
    const items = within(menu).getAllByRole('menuitem');
    const active = within(menu).getByRole('menuitem', { current: true });
    expect(active).toHaveTextContent(name);
    expect(active).toHaveAttribute('aria-disabled', 'true');
    expect(active.closest('a')).toBeNull();
    expect(active).not.toHaveAttribute('href');
    expect(active).not.toHaveAccessibleName(/Opens in a new tab/);
    expect(
      items.map((item) =>
        item.querySelector('img')?.getAttribute('src')?.split('/').pop()
      )
    ).toEqual([
      'teacherbuddy.png',
      'the-coding-vault.png',
      'it-counts.png',
      'website.png',
      'dashboard.png',
    ]);
    for (const item of items) {
      expect(item.querySelector('img')).toHaveAttribute('alt', '');
    }
  }
);

it('links only to the other apps in new tabs, without forwarding a draft or hash', async () => {
  vi.stubEnv('NEXT_PUBLIC_BUBBLES_DEV_PORTS', 'teacherbuddy=3102');
  history.replaceState(null, '', '/de/vault/entries/new?draft=private#editor');
  const user = userEvent.setup();
  render(
    <LanguageProvider language="de">
      <AppSwitcher current="dashboard" />
    </LanguageProvider>
  );

  const trigger = screen.getByRole('button', { name: 'App wechseln' });
  await user.tab();
  expect(trigger).toHaveFocus();
  await user.keyboard('{Enter}');
  const menu = await screen.findByRole('menu');
  const links = within(menu).getAllByRole('menuitem', { current: false });
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    'https://teacherbuddy.mrbubbles-src.dev/de',
    'https://thecodingvault.mrbubbles-src.dev/de',
    'https://it-counts.mrbubbles-src.dev/de',
    'https://mrbubbles-src.dev/de',
  ]);
  for (const link of links) {
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveAccessibleName(/Öffnet einen neuen Tab/);
  }
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});

it('uses the local hosts in development and identifies the private dashboard', async () => {
  vi.stubEnv('NODE_ENV', 'development');
  const user = userEvent.setup();
  render(
    <LanguageProvider language="en">
      <AppSwitcher current="it-counts" />
    </LanguageProvider>
  );
  await user.click(screen.getByRole('button', { name: 'Switch apps' }));
  const items = within(await screen.findByRole('menu')).getAllByRole(
    'menuitem',
    { current: false }
  );
  expect(items.map((item) => item.getAttribute('href'))).toEqual([
    'http://teacherbuddy.mrbubbles.test:3002/en',
    'http://vault.mrbubbles.test:3001/en',
    'http://website.mrbubbles.test:3000/en',
    'http://dashboard.mrbubbles.test:3004/en',
  ]);
  const dashboard = screen.getByRole('menuitem', {
    name: /Dashboard.*Private/,
  });
  expect(dashboard).toHaveAttribute('target', '_blank');
  expect(dashboard).toHaveAttribute('rel', 'noopener noreferrer nofollow');
});

it('limits local overrides to valid ports on the existing app hosts', async () => {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv(
    'NEXT_PUBLIC_BUBBLES_DEV_PORTS',
    'teacherbuddy=3102&the-coding-vault=3101&it-counts=65536&website=123@other.test'
  );
  const user = userEvent.setup();
  render(
    <LanguageProvider language="de">
      <AppSwitcher current="dashboard" />
    </LanguageProvider>
  );

  await user.click(screen.getByRole('button', { name: 'App wechseln' }));
  const items = within(await screen.findByRole('menu')).getAllByRole(
    'menuitem',
    { current: false }
  );
  expect(items.map((item) => item.getAttribute('href'))).toEqual([
    'http://teacherbuddy.mrbubbles.test:3102/de',
    'http://vault.mrbubbles.test:3101/de',
    'http://itcounts.mrbubbles.test:3003/de',
    'http://website.mrbubbles.test:3000/de',
  ]);
});
