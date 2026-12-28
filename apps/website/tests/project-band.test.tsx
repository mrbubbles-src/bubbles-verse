import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { ProjectBand } from '@/components/projects/project-band';
import de from '@/i18n/de.json';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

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

it('hands the loop to touch, waits for inertia and resumes from the manual position', () => {
  vi.useFakeTimers();
  let visibility: (entries: { isIntersecting: boolean }[]) => void;
  let resizeCopy: () => void;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof visibility) {
        visibility = callback;
      }
      observe() {}
      disconnect() {}
    }
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: () => void) {}
      observe(element: Element) {
        if (element.matches('.project-track > [aria-hidden]'))
          resizeCopy = this.callback;
      }
      disconnect() {}
      unobserve() {}
    }
  );

  const { unmount } = renderBand();
  const viewport = screen.getByRole('group', { name: de.projects.more });
  viewport.getAnimations = () => [];
  Object.defineProperties(viewport, {
    clientWidth: { value: 390 },
    scrollWidth: { value: 1410 },
  });
  const copy = viewport.querySelector('.project-track > [aria-hidden]')!;
  let width = 366;
  Object.defineProperty(copy, 'offsetWidth', { get: () => width });
  const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  tick(1000);
  expect(viewport.scrollLeft).toBe(0);
  visibility!([{ isIntersecting: true }]);
  tick(1000);
  expect(viewport.scrollLeft).toBeCloseTo(20, 0);

  fireEvent.touchStart(viewport);
  viewport.scrollLeft = 800;
  tick(4000);
  expect(viewport.scrollLeft).toBe(800);
  fireEvent.touchEnd(viewport);
  tick(1500);
  viewport.scrollLeft = 1010;
  fireEvent.scroll(viewport);
  tick(2500);
  expect(viewport.scrollLeft).toBe(1010);
  tick(1500);
  expect(viewport.scrollLeft).toBeCloseTo(10, 0);

  // Keyboard focus or reduced motion hides the copy and leaves only native scrolling.
  width = 0;
  resizeCopy!();
  const rest = viewport.scrollLeft;
  tick(4000);
  expect(viewport.scrollLeft).toBe(rest);
  width = 366;
  resizeCopy!();
  tick(1000);
  expect(viewport.scrollLeft).toBeGreaterThan(rest);
  fireEvent.click(screen.getByRole('button', { name: de.projects.pause }));
  viewport.scrollLeft = 190;
  fireEvent.touchEnd(viewport);
  // An entry queued before disconnect may arrive after the explicit pause.
  visibility!([{ isIntersecting: true }]);
  resizeCopy!();
  tick(4500);
  expect(viewport.scrollLeft).toBe(190);

  fireEvent.click(screen.getByRole('button', { name: de.projects.resume }));
  visibility!([{ isIntersecting: true }]);
  fireEvent.touchStart(viewport);
  fireEvent.touchEnd(viewport);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
  tick(4500);
  expect(viewport.scrollLeft).toBe(190);
});
