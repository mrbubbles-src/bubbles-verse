import type { CareerDraft } from '@bubbles/website-content/sections';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import CareerPreview from '@/components/website-sections/career-preview';
import { SectionWorkspace } from '@/components/website-sections/workspace';

vi.mock(import('next/navigation'), async (original) => ({
  ...(await original()),
  useRouter: vi.fn().mockReturnValue({ refresh: vi.fn() }),
}));

vi.mock('@/public/images/icon/bubbles-verse-dashboard-icon.webp', () => ({
  default: { src: '/test-orbit.webp', width: 80, height: 80 },
}));

const training: Extract<CareerDraft, { kind: 'organization' }> = {
  kind: 'organization',
  order: 1,
  companyName: 'Campus',
  companyWebsite: 'https://example.test',
  marker: 'education',
  isCurrentEmployer: true,
  copy: {
    de: { periodLabel: 'Früher', summary: 'Kurs' },
    en: { periodLabel: 'Earlier', summary: 'Course' },
  },
  positions: [
    {
      id: 'one',
      employmentPeriod: { start: '09.2023', end: '10.2023' },
      isExpanded: true,
      copy: {
        de: {
          title: 'Tutor',
          description:
            '**Lernen** [Link](https://example.test/guide) [Bad](javascript:bad) ![Hidden](https://unsafe.example/img)',
        },
        en: { title: 'Teacher', description: 'Lessons' },
      },
    },
  ],
};

it('shows public icons, links, allowed role Markdown and the right month counting rules', async () => {
  const user = userEvent.setup();
  const { container, rerender } = render(
    <CareerPreview draft={training} language="de" />
  );
  expect(container.querySelector('[data-marker="education"]')).toHaveClass(
    'text-primary'
  );
  expect(screen.getByText('Lernen').tagName).toBe('STRONG');
  expect(
    screen.getByRole('link', { name: 'Website von Campus' })
  ).toHaveAttribute('href', 'https://example.test');
  expect(screen.getByRole('link', { name: 'Link' })).toHaveAttribute(
    'href',
    'https://example.test/guide'
  );
  expect(screen.queryByRole('link', { name: 'Bad' })).toBeNull();
  expect(container.querySelector('img')).toBeNull();
  expect(screen.getByText(/1 Mon\./)).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Tutor' })
  ).toHaveAccessibleDescription('09.2023 – 10.2023 · 1 Mon.');
  await user.click(screen.getByRole('button', { name: 'Tutor' }));
  expect(screen.getByRole('button', { name: 'Tutor' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  await user.click(screen.getByRole('button', { name: 'Tutor' }));
  rerender(
    <CareerPreview
      draft={{
        ...training,
        marker: 'startup',
        companyWebsite: 'https://user:pass@example.test',
      }}
      language="en"
    />
  );
  expect(
    container.querySelector('[data-marker="startup"]')
  ).toBeInTheDocument();
  expect(screen.getByText('Lessons')).toBeVisible();
  expect(screen.getByText(/2 mo/)).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Teacher' })
  ).toHaveAccessibleDescription(/09.2023 – 10.2023 · 2 mo/);
  expect(screen.queryByRole('link')).toBeNull();
  rerender(
    <CareerPreview
      draft={{
        ...training,
        marker: undefined,
        positions: [
          {
            ...training.positions[0]!,
            employmentPeriod: { start: '0', end: '2023' },
          },
        ],
      }}
      language="de"
    />
  );
  expect(screen.queryByText(/NaN|2023 ·/)).toBeNull();
});

it('shows the personal milestone without any organization or role controls', () => {
  const copy = { title: 'Pause', description: 'Zeit', periodLabel: '2023' };
  const { container } = render(
    <CareerPreview
      draft={{ kind: 'milestone', copy: { de: copy, en: copy }, order: 1 }}
      language="de"
    />
  );
  expect(
    container.querySelector('[data-marker="milestone"]')
  ).toBeInTheDocument();
  expect(screen.getByText('Zeit')).toBeVisible();
  expect(screen.queryByRole('button')).toBeNull();
});

it('previews the chosen symbol and lets editors select roles by name and period', async () => {
  const user = userEvent.setup();
  render(
    <SectionWorkspace
      section="career"
      stage="development"
      website="http://website.mrbubbles.test:3000"
      initial={[
        { id: 'one', draft: training, revision: 1, publishedRevision: 1 },
      ]}
    />
  );
  const button = (name: string) => screen.getByRole('button', { name });
  await user.click(button('Campus bearbeiten'));
  await user.click(button('Gründung'));
  expect(button('Gründung')).toHaveAttribute('aria-pressed', 'true');
  const link = await screen.findByRole('link', { name: 'Website von Campus' });
  expect(
    link.closest('[lang]')!.querySelector('[data-marker="startup"]')
  ).toBeInTheDocument();
  await user.click(button('Rolle hinzufügen'));
  const items = within(screen.getByRole('group', { name: 'Rolle bearbeiten' }));
  expect(
    items.getByRole('button', { name: /DE unvollständig/ })
  ).toHaveAttribute('aria-pressed', 'true');
  await user.click(items.getByRole('button', { name: /Tutor.*09.2023/ }));
  expect(
    screen.getByRole('textbox', { name: 'Rollenbezeichnung' })
  ).toHaveValue('Tutor');
});
