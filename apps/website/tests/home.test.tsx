import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';

import { WorkExperience } from '@/components/career/work-experience';
import { MascotFamily } from '@/components/mascot-family';
import { Projects } from '@/components/projects/projects';
import { careerFor } from '@/data/career';
import { mascotsFor } from '@/data/mascots';
import { projectsFor } from '@/data/projects';
import { getDictionary } from '@/i18n/dictionaries';

const de = await getDictionary('de');

const mascots = mascotsFor('de');
const projects = projectsFor('de');
const previewProjects = projectsFor('de', 'preview');

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

it('opens a shared story directly and keeps the selected sibling link current', async () => {
  window.history.replaceState(null, '', '/de#dotty');
  const user = userEvent.setup();
  render(<MascotFamily labels={de.mascots} items={mascots} />);
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Dotbert');
  await user.click(screen.getByRole('tab', { name: 'Buddy' }));
  expect(window.location.hash).toBe('#buddy');
});

it('keeps real projects separate from preview data and only shows available destinations', () => {
  render(<Projects labels={de.projects} mascots={mascots} items={projects} />);
  const entries = screen.getAllByRole('article');
  expect(
    entries.map((project) => within(project).getByRole('heading').textContent)
  ).toEqual([
    'The Coding Vault',
    'TeacherBuddy',
    'It Counts',
    'Faverelay',
    'Bubbles Express Generator',
  ]);
  expect(within(entries[3]!).queryByRole('link')).toBeNull();
  expect(
    screen.getByRole('link', { name: 'Live-Seite von It Counts' })
  ).toHaveAttribute('href', 'https://it-counts.mrbubbles-src.dev');
  const generator = within(entries[4]!);
  expect(generator.getAllByRole('link')).toHaveLength(1);
  expect(generator.getByRole('link')).toHaveAccessibleName(
    'Bubbles Express Generator auf GitHub'
  );
});

it('keeps the first four pins by rank and leaves overflow in the stack with unpinned projects', () => {
  const items = [6, 3, 5, 1, 4, 2].map((rank) => ({
    id: String(rank),
    title: `Projekt ${rank}`,
    featuredDescription: 'Test',
    shortDescription: 'Test',
    ...(rank === 5 ? {} : { pin: rank }),
  }));
  const { container, rerender } = render(
    <Projects labels={de.projects} mascots={mascots} items={items} />
  );
  expect(
    screen
      .getAllByRole('article')
      .map((item) => within(item).getByRole('heading').textContent)
  ).toEqual([1, 2, 3, 4, 6, 5].map((rank) => `Projekt ${rank}`));
  expect(container.querySelectorAll('.featured article')).toHaveLength(4);
  expect(container.querySelectorAll('.project-stack article')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: /Laufband/ })).toBeNull();
  rerender(
    <Projects
      labels={de.projects}
      mascots={mascots}
      items={items.slice(0, 1)}
    />
  );
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.queryByText('Weitere Projekte')).toBeNull();
  rerender(<Projects labels={de.projects} mascots={mascots} items={[]} />);
  expect(container).toBeEmptyDOMElement();
});

it('switches to the strip at three additional projects and excludes visual copies from keyboard navigation', () => {
  const { container } = render(
    <Projects
      labels={de.projects}
      mascots={mascots}
      items={[...projects, ...previewProjects]}
    />
  );
  expect(
    screen.getByRole('button', { name: 'Laufband anhalten' })
  ).toBeVisible();
  expect(screen.getAllByRole('article')).toHaveLength(7);
  expect(
    screen.getAllByRole('link', { name: /Generator auf GitHub/ })
  ).toHaveLength(1);
  expect(
    container.querySelector('.project-track [aria-hidden="true"] a')
  ).toHaveAttribute('tabindex', '-1');
});

it('shows one projects heading if all entries are unpinned', () => {
  render(
    <Projects
      labels={de.projects}
      mascots={mascots}
      items={[
        ...previewProjects,
        {
          id: 'extra',
          title: 'Extra',
          featuredDescription: 'Test',
          shortDescription: 'Test',
        },
      ]}
    />
  );
  expect(
    screen.getByRole('heading', { name: 'Projekte', level: 2 })
  ).toBeVisible();
  expect(screen.queryByText('Weitere Projekte')).toBeNull();
  expect(screen.getAllByRole('article')).toHaveLength(3);
});

it('connects each project mention to the matching story when its anchor receives focus', () => {
  render(
    <>
      <Projects labels={de.projects} mascots={mascots} items={projects} />
      <MascotFamily labels={de.mascots} items={mascots} />
    </>
  );
  for (const name of ['Buddy', 'Dotty', 'Vaulty']) {
    const tab = screen.getByRole('tab', { name });
    expect(screen.getByRole('link', { name })).toHaveAttribute(
      'href',
      `#${tab.id}`
    );
    fireEvent.focus(tab);
    expect(tab).toHaveAttribute('aria-selected', 'true');
  }
});

it('tells the four siblings’ stories by keyboard and pointer', async () => {
  const user = userEvent.setup();
  render(<MascotFamily labels={de.mascots} items={mascots} />);
  expect(screen.getAllByRole('tabpanel', { hidden: true })).toHaveLength(
    mascots.length
  );
  expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
  expect(screen.getByRole('tab', { name: 'Buddy' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Unterricht');
  await user.click(screen.getByRole('tab', { name: 'Vaulty' }));
  expect(screen.getByRole('tabpanel')).toHaveTextContent(
    'Bewahrerin des Wissens'
  );
  await user.click(screen.getByRole('tab', { name: 'Buddy' }));
  await user.keyboard('{ArrowRight}{ArrowRight}');
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Dotbert');
  await user.click(screen.getByRole('tab', { name: 'Orbit' }));
  expect(screen.getByRole('tabpanel')).toHaveTextContent(
    'Im Dashboard laufen die Fäden zusammen'
  );
});

it('opens career stations independently and exposes individual DCI roles by keyboard', async () => {
  const user = userEvent.setup();
  render(
    <WorkExperience
      language="de"
      labels={de.career}
      experiences={careerFor('de')}
    />
  );
  const novari = screen.getByRole('button', { name: /Novari Education/ });
  const dci = screen.getByRole('button', {
    name: /2024.*Digital Career Institute/,
  });
  const training = screen.getByRole('button', {
    name: /2022.*Digital Career Institute/,
  });
  expect(novari).toHaveAttribute('aria-expanded', 'false');
  expect(novari).toHaveTextContent('Mitgründer und Entwickler');
  expect(dci).toHaveTextContent('Vom Kursteilnehmer zum Junior Teacher');
  await user.tab();
  await user.keyboard('{Enter}');
  expect(novari).toHaveAttribute('aria-expanded', 'true');
  await user.click(dci);
  const role = screen.getByRole('button', { name: 'Junior Teacher' });
  await user.click(role);
  expect(
    screen.getByText(
      'Als ich am DCI angefangen habe, saß ich selbst noch im Kurs. Zwei Jahre später stand ich vorne und habe Webentwicklung unterrichtet.'
    )
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: /Assistant Teacher/ })
  ).toBeVisible();
  await user.click(training);
  expect(
    screen.getByRole('button', { name: /Weiterbildung Fullstack/ })
  ).toBeVisible();
  await user.click(novari);
  expect(dci).toHaveAttribute('aria-expanded', 'true');
  await user.click(dci);
  expect(dci).toHaveAttribute('aria-expanded', 'false');
});

it('orders pinned projects, shows available links and handles missing or broken images', () => {
  render(
    <Projects
      labels={de.projects}
      mascots={mascots}
      items={[
        {
          id: 'one',
          title: 'Nur GitHub',
          featuredDescription: 'A',
          shortDescription: 'A',
          pin: 5,
          github: 'https://github.com/example',
          image: '/broken.jpg',
        },
        {
          id: 'two',
          title: 'Beide Links',
          featuredDescription: 'B',
          shortDescription: 'B',
          pin: 1,
          github: '/repo',
          live: '/demo',
        },
        {
          id: 'three',
          title: 'Ohne Links',
          featuredDescription: 'C',
          shortDescription: 'C',
        },
        {
          id: 'four',
          title: 'Nur live',
          featuredDescription: 'D',
          shortDescription: 'D',
          live: '/live',
        },
      ]}
    />
  );
  const entries = screen.getAllByRole('article');
  expect(
    entries.map((e) => within(e).getByRole('heading').textContent)
  ).toEqual(['Beide Links', 'Nur GitHub', 'Ohne Links', 'Nur live']);
  expect(entries.map((e) => within(e).queryAllByRole('link').length)).toEqual([
    2, 1, 0, 1,
  ]);
  expect(
    screen.getByRole('link', { name: 'Live-Seite von Beide Links' })
  ).toHaveAttribute('href', '/demo');
  expect(
    screen.getByRole('link', { name: 'Beide Links auf GitHub' })
  ).toHaveAttribute('href', '/repo');
  fireEvent.error(within(entries[1]!).getByRole('presentation'));
  expect(within(entries[1]!).getByText('Bild nicht verfügbar')).toBeVisible();
  expect(within(entries[2]!).getByText('Bild nicht verfügbar')).toBeVisible();
});
