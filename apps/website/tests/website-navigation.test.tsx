import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

import { WorkExperience } from '@/components/career/work-experience';
import { PrivacyNotice } from '@/components/legal/privacy';
import { MascotFamily } from '@/components/mascot-family';
import { Contact, SiteFooter } from '@/components/site-footer';
import { mascotAnchors } from '@/data/mascot-anchors';
import { mascotsFor } from '@/data/mascots';
import { getDictionary } from '@/i18n/dictionaries';

const de = await getDictionary('de');

const mascots = mascotsFor('de');

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

it('credits the palette in German while keeping both legal links on site', async () => {
  render(await SiteFooter({ language: 'de', labels: de.footer }));
  const footer = within(screen.getByRole('contentinfo'));
  expect(footer.getByText(/Farben inspiriert von/)).toBeVisible();
  const credit = footer.getByRole('link', { name: 'Catppuccin' });
  expect(credit).toHaveAttribute(
    'href',
    'https://github.com/catppuccin/catppuccin'
  );
  expect(credit).toHaveAttribute('target', '_blank');
  expect(credit).toHaveAttribute('rel', 'noopener noreferrer');
  for (const name of ['Impressum', 'Datenschutz']) {
    expect(footer.getByRole('link', { name })).not.toHaveAttribute('target');
  }
});

it('prerenders Buddy before the browser reads the fragment', () => {
  const page = document.createElement('div');
  page.innerHTML = renderToStaticMarkup(
    <MascotFamily labels={de.mascots} items={mascots} />
  );
  expect(page.querySelector('.siblings')).toHaveAttribute('data-default');
  expect(page.querySelector('[aria-selected="true"]')).toHaveTextContent(
    'Buddy'
  );
  expect(page.querySelector('[role="tabpanel"]')).toHaveTextContent(
    'Unterricht'
  );
});

it('gives the default story a link when its selected tab is clicked', async () => {
  const user = userEvent.setup();
  window.history.replaceState({ visit: 2 }, '', '/de?from=test#bubbles-verse');
  render(<MascotFamily labels={de.mascots} items={mascots} />);
  const buddy = screen.getByRole('tab', { name: 'Buddy', selected: true });
  await user.click(buddy);
  expect(window.location.search + window.location.hash).toBe(
    '?from=test#buddy'
  );
  expect(window.history.state).toEqual({ visit: 2 });
  expect(buddy).toHaveAttribute('aria-selected', 'true');
});

it('stops using the initial URL target when switching stories after a deep link', async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, '', '/de#dotty');
  const { container } = render(
    <MascotFamily labels={de.mascots} items={mascots} />
  );
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Dotbert');
  await user.click(screen.getByRole('tab', { name: 'Orbit' }));
  expect(container.querySelector('.siblings')).not.toHaveAttribute(
    'data-default'
  );
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Klemmbrett');
  expect(window.location.hash).toBe('#orbit');
});

it('previews the underline without changing the open story or URL', async () => {
  const user = userEvent.setup();
  render(<MascotFamily labels={de.mascots} items={mascots} />);
  const buddy = screen.getByRole('tab', { name: 'Buddy' });
  const dotty = screen.getByRole('tab', { name: 'Dotty' });
  await user.hover(dotty);
  expect(dotty.querySelector('.moving-line')).not.toBeNull();
  expect(buddy).toHaveAttribute('aria-selected', 'true');
  expect(window.location.hash).toBe('');
  await user.unhover(dotty);
  expect(buddy.querySelector('.moving-line')).not.toBeNull();
});

it('supports additional, reordered and removed siblings without hard-coded tabs', async () => {
  const user = userEvent.setup();
  const extra = {
    id: 'extra',
    name: 'Pip',
    line: 'Hallo!',
    image: '/pip.webp',
    story: 'Eine neue Geschichte.',
  };
  const { rerender } = render(
    <MascotFamily labels={de.mascots} items={[extra, ...mascots]} />
  );
  expect(screen.getByRole('tabpanel')).toHaveTextContent(extra.story);
  await user.click(screen.getByRole('tab', { name: 'Orbit' }));
  rerender(<MascotFamily labels={de.mascots} items={[extra]} />);
  expect(screen.getByRole('tab', { name: 'Pip' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(screen.getByRole('tabpanel')).toHaveTextContent(extra.story);
  rerender(<MascotFamily labels={de.mascots} items={[]} />);
  expect(screen.queryByRole('tablist')).toBeNull();
});

it('opens external websites separately and keeps legal routes, email and page anchors local', async () => {
  const user = userEvent.setup();
  render(
    <>
      <PrivacyNotice language="de" />
      <Contact heading={de.contact} />
      <WorkExperience
        language="de"
        labels={de.career}
        experiences={[
          {
            id: 'station',
            companyName: 'Station',
            companyWebsite: 'https://example.org/',
            periodLabel: '2022',
            positions: [
              {
                id: 'role',
                title: 'Rolle',
                employmentPeriod: {},
                isExpanded: true,
                description:
                  '[Mehr](https://example.org/details) [Kontakt](#kontakt)',
              },
            ],
          },
        ]}
      />
    </>
  );
  await user.click(screen.getByRole('button', { name: /Station/ }));
  const links = screen.getAllByRole('link');
  expect(
    links.filter((a) => a.getAttribute('href')?.startsWith('https:'))
  ).toHaveLength(8);
  for (const [label, url] of [
    ['Vercel Inc.', 'https://vercel.com/legal/dpa'],
    ['Cloudinary', 'https://cloudinary.com/privacy'],
    ['Apple iCloud Mail', 'https://www.apple.com/de/legal/privacy/de-ww/'],
    ['LDI NRW', 'https://www.ldi.nrw.de/'],
  ] as const) {
    expect(screen.getByRole('link', { name: label })).toHaveAttribute(
      'href',
      url
    );
  }
  for (const a of links) {
    if (a.getAttribute('href')?.startsWith('https:')) {
      expect(a).toHaveAttribute('target', '_blank');
      expect(a).toHaveAttribute('rel', 'noopener noreferrer');
    } else {
      expect(a).not.toHaveAttribute('target');
    }
  }
  expect(
    within(screen.getByRole('region', { name: 'Schreib mir.' })).getByRole(
      'link',
      { name: 'GitHub' }
    )
  ).toBeVisible();
});

it('keeps an incoming publication ID usable and switches to the readable name', async () => {
  const id = 'mascot-12345678-4321-4321-8321-000000000001';
  const user = userEvent.setup();
  const extra = {
    ...mascots[0]!,
    id,
    name: 'Shellby',
    alt: 'Ein grünes Terminal',
  };
  window.history.replaceState({ key: 'kept' }, '', '/de?src=test#' + id);
  render(<MascotFamily labels={de.mascots} items={[...mascots, extra]} />);
  const tab = screen.getByRole('tab', { name: 'Shellby', selected: true });
  expect(tab).toHaveAttribute('id', 'shellby');
  expect(within(tab).getByAltText('Ein grünes Terminal')).toBeInTheDocument();
  expect(window.location.search + window.location.hash).toBe(
    '?src=test#shellby'
  );
  await user.click(screen.getByRole('tab', { name: 'Orbit' }));
  expect(window.location.hash).toBe('#orbit');
  expect(window.history.state).toMatchObject({ key: 'kept' });
});

it('keeps duplicate names and page landmarks distinct across sorting', () => {
  const names = [
    { id: 'z', name: 'Änne' },
    { id: 'a', name: 'Anne' },
    { id: 'c', name: 'Kontakt' },
    { id: 'd', name: '✦' },
    { id: 'e', name: '田中' },
  ];
  const anchors = mascotAnchors(names);
  expect(anchors).toEqual(mascotAnchors([...names].reverse()));
  expect(anchors.get('z')).toBe('anne-2');
  expect(anchors.get('a')).toBe('anne');
  expect(anchors.get('c')).toBe('kontakt-2');
  expect(anchors.get('d')).toBe('mascot');
  expect(anchors.get('e')).toBe('田中');
});
