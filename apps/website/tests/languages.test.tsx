import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { WorkExperience } from '@/components/career/work-experience';
import { MascotFamily } from '@/components/mascot-family';
import { Projects } from '@/components/projects/projects';
import { Contact, SiteFooter } from '@/components/site-footer';
import { careerFor } from '@/data/career';
import { pageMetadata, paths } from '@/data/languages';
import { mascotsFor } from '@/data/mascots';
import { projectsFor } from '@/data/projects';
import { getDictionary } from '@/i18n/dictionaries';

const de = await getDictionary('de');
const en = await getDictionary('en');

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

it('keeps canonical and alternate addresses in sync for every route pair', () => {
  for (const page of ['home', 'imprint', 'privacy'] as const) {
    for (const language of ['de', 'en'] as const) {
      const metadata = pageMetadata(
        language,
        page,
        language === 'de' ? de.footer : en.footer
      );
      expect(metadata.alternates).toEqual({
        canonical: paths[language][page],
        languages: {
          de: paths.de[page],
          en: paths.en[page],
          'x-default': page === 'home' ? '/' : paths.de[page],
        },
      });
      if (page !== 'home') expect(metadata.robots).toEqual({ index: false });
    }
  }
});

it('keeps project order, destinations and linked stories across both languages', async () => {
  const user = userEvent.setup();
  const german = projectsFor('de');
  const english = projectsFor('en');
  for (const [index, project] of english.entries()) {
    const { featuredDescription, shortDescription, ...shared } = project;
    expect(german[index]).toMatchObject(shared);
    expect(featuredDescription).not.toBe(german[index]?.featuredDescription);
    expect(shortDescription).not.toBe(german[index]?.shortDescription);
  }

  const items = mascotsFor('en');
  window.history.replaceState(null, '', '/en#dotty');
  render(
    <>
      <Projects labels={en.projects} items={english} mascots={items} />
      <MascotFamily labels={en.mascots} items={items} />
    </>
  );
  expect(
    screen.getByRole('link', { name: 'Visit TeacherBuddy' })
  ).toHaveAttribute('target', '_blank');
  expect(screen.getByRole('link', { name: 'Vaulty' })).toHaveAttribute(
    'href',
    '#vaulty'
  );
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Yes, it counts.');
  await user.click(screen.getByRole('tab', { name: 'Buddy' }));
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Any volunteers?');
  expect(window.location.pathname + window.location.hash).toBe('/en#buddy');
});

it('translates the heading and selected story together when the language changes', () => {
  const { rerender } = render(
    <MascotFamily labels={en.mascots} items={mascotsFor('en')} />
  );
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Any volunteers?');
  rerender(<MascotFamily labels={de.mascots} items={mascotsFor('de')} />);
  expect(screen.getByRole('tabpanel')).toHaveTextContent(
    'Wer möchte denn mal?'
  );
});

it('localizes dates, disclosures, contact and credits together', async () => {
  const user = userEvent.setup();
  render(
    <>
      <WorkExperience
        language="en"
        labels={en.career}
        experiences={careerFor('en')}
      />
      <Contact heading={en.contact} />
      {await SiteFooter({ language: 'en', labels: en.footer })}
    </>
  );
  await user.click(screen.getByRole('button', { name: /Novari Education/ }));
  expect(screen.getByText('Present')).toBeVisible();
  expect(screen.getByText(/There are two of us/)).toBeVisible();
  await user.click(
    screen.getByRole('button', { name: /2024.*Digital Career Institute/ })
  );
  await user.click(screen.getByRole('button', { name: 'Junior Teacher' }));
  expect(screen.getByText(/When I started at DCI/)).toBeVisible();
  expect(screen.getByText('8 mo')).toBeVisible();
  await user.click(
    screen.getByRole('button', { name: /2022.*Digital Career Institute/ })
  );
  expect(screen.getByText('1 yr', { exact: true })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Get in touch.' })).toBeVisible();
  const footer = within(screen.getByRole('contentinfo'));
  expect(footer.getByText(/Colours inspired by/)).toBeVisible();
  expect(footer.getByRole('link', { name: 'Privacy' })).toHaveAttribute(
    'href',
    '/en/privacy'
  );
  expect(footer.getByRole('link', { name: 'Legal notice' })).toHaveAttribute(
    'href',
    '/en/legal-notice'
  );
});
