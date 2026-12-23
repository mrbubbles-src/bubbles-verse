import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { ProjectBand } from '@/components/projects/project-band';
import de from '@/i18n/de.json';

/** Mounts a loop with one non-interactive project and two independent links. */
function renderBand() {
  const articles = (copy: boolean) =>
    ['A', 'B', 'C'].map((name) => (
      <article key={name}>
        {name === 'B' ? (
          name
        ) : (
          <a href={`#${name}`} tabIndex={copy ? -1 : undefined}>
            {name}
          </a>
        )}
      </article>
    ));

  return render(
    <ProjectBand labels={de.projects} count={3} copies={articles(true)}>
      {articles(false)}
    </ProjectBand>
  );
}

it('keeps the explicit pause selection when browsing the static list and returning to the loop', async () => {
  const user = userEvent.setup();
  renderBand();
  const pause = screen.getByRole('button', { name: 'Laufband anhalten' });
  const list = screen.getByRole('button', { name: /als Liste anzeigen/ });
  const track = document.getElementById('other-projects');
  expect(track).toHaveAttribute('data-paused', 'false');
  await user.click(pause);
  expect(track).toHaveAttribute('data-paused', 'true');
  await user.click(list);
  expect(list).toHaveAttribute('aria-expanded', 'true');
  expect(screen.queryByRole('button', { name: /Laufband/ })).toBeNull();
  expect(screen.getAllByRole('article', { hidden: true })).toHaveLength(3);
  await user.click(list);
  expect(list).toHaveAttribute('aria-expanded', 'false');
  await user.click(screen.getByRole('button', { name: 'Laufband fortsetzen' }));
  expect(
    screen.getByRole('button', { name: 'Laufband anhalten' })
  ).toBeVisible();
});

it('presents the original articles once, keeps keyboard focus visible and allows clicks on copies', async () => {
  const user = userEvent.setup();
  renderBand();
  render(<a href="#next">Weiter</a>);
  expect(
    screen.getByRole('region', { name: 'Weitere Projekte' })
  ).toBeVisible();
  const originals = screen.getAllByRole('article');
  expect(originals).toHaveLength(3);
  const scrollIntoView = vi.fn();
  Object.defineProperty(originals[2], 'scrollIntoView', {
    value: scrollIntoView,
  });
  screen.getByRole('button', { name: /als Liste anzeigen/ }).focus();
  await user.tab();
  expect(screen.getByRole('link', { name: 'A' })).toHaveFocus();
  await user.tab();
  expect(screen.getByRole('link', { name: 'C' })).toHaveFocus();
  expect(scrollIntoView).toHaveBeenCalledOnce();
  await user.tab();
  expect(screen.getByRole('link', { name: 'Weiter' })).toHaveFocus();
  const copy = screen.getAllByText('A')[1]!;
  expect(copy).toHaveAttribute('href', '#A');
  expect(fireEvent.mouseDown(copy)).toBe(false);
  expect(fireEvent.click(copy)).toBe(true);
});
