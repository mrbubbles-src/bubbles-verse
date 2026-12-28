import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

import { CareerViewport } from '@/components/career/career-viewport';
import { WorkExperience } from '@/components/career/work-experience';
import { Crew } from '@/components/crew';
import { PrivacyNotice } from '@/components/legal/privacy';
import { MascotFamily } from '@/components/mascot-family';
import { Contact, SiteFooter } from '@/components/site-footer';
import { Sky } from '@/components/sky';
import { SkyMotionProvider } from '@/components/sky-motion';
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
  expect(
    within(screen.getByRole('tabpanel')).getByRole('heading')
  ).toHaveTextContent('Buddy');
  expect(dotty.querySelector('.moving-line')).not.toBeNull();
  expect(buddy).toHaveAttribute('aria-selected', 'true');
  expect(window.location.hash).toBe('');
  await user.unhover(dotty);
  expect(buddy.querySelector('.moving-line')).not.toBeNull();
});

it('keeps the selected portrait, full name, quote and story together across groups', async () => {
  const user = userEvent.setup();
  const family = Array.from({ length: 8 }, (_, i) => ({
    id: 'key-' + i,
    name: 'Geschwisterchen ' + i,
    image: '/portrait-' + i + '.webp',
    line: 'Leitsatz ' + i,
    story: 'Geschichte ' + i,
  }));
  window.history.replaceState(null, '', '/de#geschwisterchen-7');
  render(<MascotFamily labels={de.mascots} items={family} />);
  const checkStory = (i: number) => {
    const item = family[i]!;
    const tab = screen.getByRole('tab', { selected: true });
    expect(tab).toHaveAccessibleName(item.name);
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByRole('heading')).toHaveTextContent(item.name);
    expect(panel.querySelector('img')).toHaveAttribute('src', item.image);
    expect(panel).toHaveTextContent(item.line);
    expect(panel).toHaveTextContent(item.story);
    expect(window.location.hash).toBe('#geschwisterchen-' + i);
  };
  checkStory(7);
  expect(screen.getAllByRole('tab')).toHaveLength(5);
  expect(screen.getByText('Alle 8 entdecken')).toBeVisible();
  expect(screen.getByRole('tab', { name: 'Geschwisterchen 0' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: de.mascots.next }));
  checkStory(7);
  expect(screen.queryByRole('tab', { name: 'Geschwisterchen 0' })).toBeNull();
  expect(screen.getByRole('tab', { name: 'Geschwisterchen 5' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: de.mascots.previous }));
  checkStory(7);
  expect(screen.getByRole('tab', { name: 'Geschwisterchen 0' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: de.mascots.next }));
  await user.click(screen.getByRole('button', { name: de.mascots.next }));
  await user.click(screen.getByRole('tab', { name: 'Geschwisterchen 5' }));
  checkStory(5);
  await user.keyboard('{ArrowRight}');
  checkStory(6);
});

it.each([6, 12, 31])(
  'cycles through %i mascots without changing the open story or URL',
  (length) => {
    vi.useFakeTimers();
    try {
      const items = Array.from({ length }, (_, i) => ({
        ...mascots[0]!,
        id: 'sample-' + i,
        name: 'Sample ' + i,
        story: 'Story ' + i,
      }));
      window.history.replaceState(null, '', '/de#sample-2');
      const { container } = render(
        <SkyMotionProvider>
          <Sky labels={de.sky} />
          <MascotFamily labels={de.mascots} items={items} />
        </SkyMotionProvider>
      );
      const wait = (ms: number) =>
        act(() => {
          vi.advanceTimersByTime(ms);
        });
      wait(40);
      const tabs = () =>
        Array.from(container.querySelectorAll('[role="tab"]'), (n) => n.id);
      const first = tabs();
      const seen = new Set(first);
      const center = screen.getByRole('tab', { selected: true });
      const story = screen.getByRole('tabpanel');
      expect(story).toHaveTextContent('Story 2');
      for (let i = 0; i < length - 5; i++) {
        const before = tabs();
        wait(8500);
        const after = tabs();
        expect(after.filter((id) => !before.includes(id))).toHaveLength(1);
        expect(container.querySelectorAll('.orbit-anchor')).toHaveLength(
          length - 5
        );
        after.forEach((id) => seen.add(id));
        expect(center).toHaveAttribute('aria-selected', 'true');
        expect(story).toBeVisible();
        expect(location.hash).toBe('#sample-2');
      }
      expect(seen.size).toBe(length);
      fireEvent.click(screen.getByRole('button', { name: de.sky.pause }));
      expect(container.querySelector('.orbit-motion')).toBeNull();
      const stopped = tabs();
      wait(25000);
      expect(tabs()).toEqual(stopped);
      fireEvent.click(screen.getByRole('button', { name: de.mascots.next }));
      expect(tabs()).not.toEqual(stopped);
      expect(story).toHaveTextContent('Story 2');
    } finally {
      vi.useRealTimers();
    }
  }
);

it('pauses and resumes the orbit, crew drawing and career together without changing stories', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <SkyMotionProvider>
      <Sky labels={de.sky} />
      <MascotFamily labels={de.mascots} items={mascots} />
      <Crew labels={de.crew} />
      <CareerViewport className="timeline" label={de.career.stations}>
        <div data-career-summary>Station</div>
      </CareerViewport>
    </SkyMotionProvider>
  );
  const scenes = container.querySelectorAll('.orbit-stage, .mug, .timeline');
  const checkRest = (still: boolean) => {
    expect(scenes).toHaveLength(3);
    for (const scene of scenes)
      expect(scene).toHaveAttribute('data-still', String(still));
  };
  await waitFor(() => checkRest(false));
  const selected = screen.getByRole('tab', { selected: true });
  await user.click(screen.getByRole('button', { name: de.sky.pause }));
  checkRest(true);
  await user.click(screen.getByRole('button', { name: de.sky.resume }));
  checkRest(false);
  expect(screen.getByRole('tab', { selected: true })).toBe(selected);
});

it.each(['de', 'en'] as const)(
  'identifies everyone in the crew portrait in %s',
  async (language) => {
    const { crew } = await getDictionary(language);
    render(<Crew labels={crew} />);
    const section = screen.getByRole('region', { name: 'The Crew' });
    expect(within(section).getByRole('img')).toHaveAttribute(
      'alt',
      crew.portrait
    );
    const caption = section.querySelector('figcaption');
    for (const member of ['Lio Codex', 'Manuel', 'Pip Dot', 'Mika ChatGPT']) {
      expect(caption).toHaveTextContent(member);
    }
    expect(section).toHaveTextContent(crew.intro);
    expect(section).toHaveTextContent(crew.detail);
  }
);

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
    { id: 'f', name: 'Crew Title' },
  ];
  const anchors = mascotAnchors(names);
  expect(anchors).toEqual(mascotAnchors([...names].reverse()));
  expect(anchors.get('z')).toBe('anne-2');
  expect(anchors.get('a')).toBe('anne');
  expect(anchors.get('c')).toBe('kontakt-2');
  expect(anchors.get('d')).toBe('mascot');
  expect(anchors.get('e')).toBe('田中');
  expect(anchors.get('f')).toBe('crew-title-2');
});
