import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import {
  ExperiencePositionItem,
  WorkExperience,
} from '@/components/career/work-experience';
import { careerFor } from '@/data/career';
import de from '@/i18n/de.json';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('allows HTTPS role links and omits embedded images and untrusted links from published Markdown', async () => {
  const { container } = render(
    <ExperiencePositionItem
      language="de"
      labels={de.career}
      position={{
        id: 'role',
        title: 'Kurs',
        employmentPeriod: {},
        isExpanded: true,
        description:
          '**Köln** [Kurs](https://example.test/course) [ohne TLS](http://example.test) [fremder Zugang](https://name@example.test) ![Pixel](https://example.test/image.png) <img src="/tracker">',
      }}
    />
  );
  expect(await screen.findByText('Köln')).toBeVisible();
  expect(screen.getAllByRole('link')).toHaveLength(1);
  const link = screen.getByRole('link', { name: 'Kurs' });
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  expect(container.querySelector('img')).toBeNull();
});

it('limits the timeline to three closed summaries through expansions, reflow and a fourth entry', async () => {
  const user = userEvent.setup();
  const resize = new Map<Element, () => void>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: () => void) {}
      observe(element: Element) {
        resize.set(element, this.callback);
      }
      disconnect() {
        for (const [element, callback] of resize)
          if (callback === this.callback) resize.delete(element);
      }
      unobserve(element: Element) {
        resize.delete(element);
      }
    }
  );

  // Simulate responsive text metrics. The open panels and the last note
  // would each exceed the fold if included in the calculation.
  let lineHeight = 88;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      if (this.matches('.station > h3'))
        return new DOMRect(0, 0, 500, lineHeight);
      if (this.matches('.family'))
        return new DOMRect(
          0,
          0,
          500,
          this.textContent?.includes('Teststation') ? 700 : 101.5
        );
      return new DOMRect(0, 0, 500, 500);
    }
  );
  const entries = [
    ...careerFor('de'),
    {
      id: 'test',
      periodLabel: 'Früher',
      title: 'Teststation',
      description: 'Ein weiterer Eintrag.',
    },
  ];
  const { unmount } = render(
    <WorkExperience language="de" labels={de.career} experiences={entries} />
  );
  const viewport = screen.getByRole('group', {
    name: 'Stationen im Werdegang',
  });
  // jsdom provides no CSS animations for Base UI's initial thumb measurement.
  viewport.getAnimations = () => [];
  const timeline = viewport.closest<HTMLElement>('.timeline')!;
  expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(4);
  expect(timeline.style.getPropertyValue('--career-fold')).toBe('278px');
  await user.click(screen.getByRole('button', { name: /Novari Education/ }));
  await user.click(screen.getByRole('button', { name: /Digital Career/ }));
  await user.click(screen.getByRole('button', { name: 'Junior Teacher' }));
  expect(timeline.style.getPropertyValue('--career-fold')).toBe('278px');
  const first = screen.getByRole('heading', { name: /Novari Education/ });
  lineHeight = 120;
  act(() => resize.get(first)?.());
  expect(timeline.style.getPropertyValue('--career-fold')).toBe('342px');
  expect(resize.has(screen.getByRole('heading', { name: 'Teststation' }))).toBe(
    false
  );
  unmount();
  expect(resize.has(first)).toBe(false);
});

it('reveals a newly opened station at the bottom by scrolling only the timeline', async () => {
  const user = userEvent.setup();
  render(
    <WorkExperience
      language="de"
      labels={de.career}
      experiences={careerFor('de')}
    />
  );
  const viewport = screen.getByRole('group', { name: de.career.stations });
  const trigger = screen.getByRole('button', { name: /Digital Career/ });
  const scrollBy = vi.fn();
  viewport.scrollBy = scrollBy;
  Object.defineProperty(viewport, 'clientHeight', { value: 300 });
  vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 100, 500, 300)
  );
  vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 288, 500, 110)
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      return this.matches('.career-panel')
        ? new DOMRect(0, 398, 500, 220)
        : new DOMRect();
    }
  );
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(
    function (this: Element) {
      return this.matches('.career-panel') ? 220 : 0;
    }
  );
  await user.click(trigger);
  await vi.waitFor(() => expect(scrollBy).toHaveBeenCalledWith({ top: 188 }));
  await user.click(trigger);
  expect(scrollBy).toHaveBeenCalledTimes(1);
});

it('renders personal help as an ordinary note and omits an empty list', () => {
  const { container, rerender } = render(
    <WorkExperience
      language="de"
      labels={de.career}
      experiences={careerFor('de')}
    />
  );
  expect(screen.getByText(/ehrenamtlich/)).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /Familie/ })
  ).not.toBeInTheDocument();
  rerender(
    <WorkExperience language="de" labels={de.career} experiences={[]} />
  );
  expect(container).toBeEmptyDOMElement();
});

it('starts an expanded role with the open chevron and lists each skill once', async () => {
  const user = userEvent.setup();
  const items = careerFor('de');
  const current = items[0];
  if (!current || !('positions' in current) || !current.positions[0])
    throw new Error('Expected the current organization');
  current.positions[0].skills = ['React', 'TypeScript', 'React'];
  render(
    <WorkExperience language="de" labels={de.career} experiences={items} />
  );
  await user.click(screen.getByRole('button', { name: /Novari Education/ }));
  const role = screen.getByRole('button', { name: 'Mitgründer' });
  expect(role).toHaveAttribute('aria-expanded', 'true');
  expect(role.querySelector('path[d="M7 4L12 9L17 4"]')).toBeInTheDocument();
  expect(screen.getAllByText('React')).toHaveLength(1);
});
