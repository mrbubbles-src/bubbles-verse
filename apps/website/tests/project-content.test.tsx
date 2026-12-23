import type { Mascot } from '@/data/mascots';
import type { WebsiteProject } from '@/data/projects';

import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Projects } from '@/components/projects/projects';
import { mascotsFor } from '@/data/mascots';
import {
  projectDescription,
  projectDescriptionLimits,
  projectsFor,
} from '@/data/projects';
import de from '@/i18n/de.json';

const mascots = mascotsFor('de');
const projects = projectsFor('de');
const previewProjects = projectsFor('de', 'preview');
const example: WebsiteProject = {
  id: 'planner',
  title: 'TagPlaner',
  featuredDescription: 'MeinTag. Mit {mascot} plane ich meinen Tag.',
  shortDescription: 'Ein Plan mit {mascot}.',
  mascotId: 'helper',
};
const helper: Mascot = {
  id: 'helper',
  name: 'Tag',
  image: '/images/mascots/extra.webp',
  line: 'Guten Morgen!',
  story: 'Hilft beim Planen.',
};

it.each([
  ...projects,
  ...previewProjects,
  ...projectsFor('en'),
  ...projectsFor('en', 'preview'),
])('keeps both descriptions for $title within the approved limits', (item) => {
  for (const field of ['featuredDescription', 'shortDescription'] as const) {
    expect(projectDescription(item, field, mascots).valid).toBe(true);
    expect(projectDescription(item, field, []).valid).toBe(true);
  }
});

it('counts visible characters, including the resolved name, spaces and combined Unicode glyphs', () => {
  expect(projectDescriptionLimits).toEqual({
    featuredDescription: 111,
    shortDescription: 47,
  });
  for (const field of ['featuredDescription', 'shortDescription'] as const) {
    const input = {
      ...example,
      [field]: 'a'.repeat(projectDescriptionLimits[field] - 5) + ' 👋🏽{mascot}',
    };
    const exact = projectDescription(input, field, [helper]);
    expect(exact.length).toBe(exact.limit);
    expect(exact.valid).toBe(true);
    expect(
      projectDescription(input, field, [{ ...helper, name: 'Tage' }]).valid
    ).toBe(false);
    expect(
      projectDescription({ ...example, [field]: '   ' }, field, [helper]).valid
    ).toBe(false);
  }
});

it('switches descriptions by displayed placement, including the fifth ranked pin', () => {
  const { rerender } = render(
    <Projects
      labels={de.projects}
      items={[...projects, { ...example, pin: 5 }]}
      mascots={[helper]}
    />
  );
  const article = () =>
    within(
      screen.getByRole('heading', { name: example.title }).closest('article')!
    );
  expect(article().getByRole('paragraph')).toHaveTextContent(
    'Ein Plan mit Tag.'
  );
  expect(article().getByRole('link')).toHaveAttribute('href', '#helper');
  rerender(
    <Projects
      labels={de.projects}
      items={[...projects, { ...example, pin: 0 }]}
      mascots={[helper]}
    />
  );
  expect(article().getByRole('paragraph')).toHaveTextContent(
    'MeinTag. Mit Tag plane ich meinen Tag.'
  );
  expect(article().getByRole('link')).toHaveAccessibleName('Tag');
  expect(article().getByRole('paragraph').firstChild?.textContent).toBe(
    'MeinTag. Mit '
  );
});

it('updates the visible name on rename, keeps the fragment stable and falls back to plain copy on removal', () => {
  const { rerender } = render(
    <Projects
      labels={de.projects}
      items={[example]}
      mascots={[{ ...helper, name: 'Übermorgen' }]}
    />
  );
  expect(screen.getByRole('link', { name: 'Übermorgen' })).toHaveAttribute(
    'href',
    '#helper'
  );
  rerender(<Projects labels={de.projects} items={[example]} mascots={[]} />);
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.getByRole('paragraph')).toHaveTextContent(
    'Ein Plan mit TagPlaner.'
  );
});

it('opens external websites and repositories in new tabs while keeping local links in this tab', () => {
  render(
    <Projects
      labels={de.projects}
      items={[
        {
          ...example,
          live: 'https://demo.mrbubbles-src.dev',
          github: 'https://github.com/example',
        },
        { ...example, id: 'other', title: 'Intern', live: '/demo' },
      ]}
      mascots={[helper]}
    />
  );
  for (const name of ['Live-Seite von TagPlaner', 'TagPlaner auf GitHub']) {
    const link = screen.getByRole('link', { name });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  }
  expect(
    screen.getByRole('link', { name: 'Live-Seite von Intern' })
  ).not.toHaveAttribute('target');
  for (const link of screen.getAllByRole('link', { name: 'Tag' })) {
    expect(link).not.toHaveAttribute('target');
  }
});

it('keeps story links in visual copies out of the tab order', () => {
  const { container } = render(
    <Projects
      labels={de.projects}
      items={[example, ...previewProjects]}
      mascots={[helper]}
    />
  );
  expect(screen.getAllByRole('link', { name: 'Tag' })).toHaveLength(1);
  expect(
    container.querySelector('.project-track [aria-hidden="true"] .story-link')
  ).toHaveAttribute('tabindex', '-1');
});
