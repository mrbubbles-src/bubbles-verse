import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { WorkExperience } from '@/components/career/work-experience';
import { MascotFamily } from '@/components/mascot-family';
import { Projects } from '@/components/projects/projects';
import { career } from '@/data/career';

it('shows two featured projects and keeps the Express Generator as a repository-only project', () => {
  render(<Projects />);
  const entries = screen.getAllByRole('article');
  expect(
    entries.map((project) => within(project).getByRole('heading').textContent)
  ).toEqual(['The Coding Vault', 'TeacherBuddy', 'Bubbles Express Generator']);
  const generator = within(entries[2]!);
  expect(generator.getAllByRole('link')).toHaveLength(1);
  expect(generator.getByRole('link')).toHaveAccessibleName(
    'Bubbles Express Generator auf GitHub'
  );
});

it('tells the four siblings’ stories by keyboard and pointer', async () => {
  const user = userEvent.setup();
  render(<MascotFamily />);
  expect(screen.getByRole('tabpanel')).toHaveTextContent(
    'Bewahrerin des Wissens'
  );
  await user.click(screen.getByRole('tab', { name: 'Buddy' }));
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Unterricht');
  await user.keyboard('{ArrowRight}{ArrowRight}');
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Dotbert');
  await user.click(screen.getByRole('tab', { name: 'Dashboard' }));
  expect(screen.getByRole('tabpanel')).toHaveTextContent(
    'Einen Namen hat das vierte Geschwisterchen noch nicht'
  );
});

it('opens both organizations independently and exposes individual DCI roles by keyboard', async () => {
  const user = userEvent.setup();
  render(<WorkExperience experiences={career} />);
  const novari = screen.getByRole('button', { name: /Novari Education/ });
  const dci = screen.getByRole('button', { name: /Digital Career Institute/ });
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
      'Inzwischen stand ich selbst vor dem Kurs und habe Webentwicklung unterrichtet.'
    )
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: /Assistant Teacher/ })
  ).toBeVisible();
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
      items={[
        {
          id: 'one',
          title: 'Nur GitHub',
          description: 'A',
          pin: 5,
          github: 'https://github.com/example',
          image: '/broken.jpg',
        },
        {
          id: 'two',
          title: 'Beide Links',
          description: 'B',
          pin: 1,
          github: '/repo',
          live: '/demo',
        },
        { id: 'three', title: 'Ohne Links', description: 'C' },
        { id: 'four', title: 'Nur live', description: 'D', live: '/live' },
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
