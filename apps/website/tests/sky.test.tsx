import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

import { LogbookSketch } from '@/components/logbook-sketch';
import { createVisitorSequence } from '@/components/passing-planet';
import { SectionSky, Sky } from '@/components/sky';
import { SkyMotionProvider } from '@/components/sky-motion';
import { Wordmark } from '@/components/wordmark';
import de from '@/i18n/de.json';
import en from '@/i18n/en.json';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Sends the completed CSS track through React's jsdom animation listener. */
function finishAnimation(element: Element, animationName = 'crossing') {
  const end =
    'AnimationEvent' in window ? 'animationend' : 'webkitAnimationEnd';
  const event = Object.assign(new Event(end, { bubbles: true }), {
    animationName,
  });
  fireEvent(element, event);
}

it('shows the Moon and the other seven planets once per round as seen from Earth', async () => {
  const moons = {
    mercury: [],
    venus: [],
    moon: [],
    mars: ['phobos', 'deimos'],
    jupiter: ['io', 'europa', 'ganymede', 'callisto'],
    saturn: ['rhea', 'titan'],
    uranus: ['titania', 'oberon'],
    neptune: ['triton'],
  };
  expect(renderToStaticMarkup(<Sky labels={de.sky} />)).not.toContain(
    'data-world='
  );
  const { container } = render(<Sky labels={de.sky} />);
  const planet = () => container.querySelector<HTMLElement>('.planet')!;
  await waitFor(() => expect(planet()).toHaveAttribute('data-first', 'true'));
  for (let round = 0; round < 3; round++) {
    const observed = new Map<string, (string | undefined)[]>();
    for (let pass = 0; pass < 8; pass++) {
      const current = planet();
      const name = current.dataset.world!;
      const companions = current.querySelectorAll<HTMLElement>('[data-moon]');
      observed.set(
        name,
        Array.from(companions, (moon) => moon.dataset.moon)
      );
      expect(
        current.querySelector<HTMLElement>('.globe')?.style.backgroundImage
      ).toContain(`/images/sky/${name}.svg`);
      finishAnimation(current);
      const dragon = container.querySelector('.dragon-flight');
      if (pass === 3) {
        expect(dragon).toBeInTheDocument();
        finishAnimation(dragon!, 'fly-over-cologne');
      } else {
        expect(dragon).toBeNull();
      }
      expect(planet().dataset.world).not.toBe(name);
      expect(planet()).toHaveAttribute('data-first', 'false');
    }
    expect(Object.fromEntries(observed)).toEqual(moons);
  }
});

it('summons the dragon by keyboard without skipping the current world', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <SkyMotionProvider>
      <Sky labels={en.sky} />
    </SkyMotionProvider>
  );
  const summon = screen.getByRole('button', { name: 'Let the dragon fly' });
  const track = container.querySelector<HTMLDivElement>('.flight-path');
  const constellation = container.querySelector('.city-sky > .draco');
  expect(constellation?.nextElementSibling).toContainElement(track);
  expect(summon.closest('[aria-hidden]')).toBeNull();
  await waitFor(() =>
    expect(track?.querySelector('.planet')).toBeInTheDocument()
  );
  const planet = track!.querySelector('.planet');
  summon.focus();
  await user.keyboard('{Enter}');
  expect(track?.querySelector('.planet')).toBe(planet);
  expect(constellation).toHaveAttribute('data-flying', 'true');
  expect(summon).toHaveAttribute('aria-disabled', 'true');
  const dragon = container.querySelector('.dragon-flight')!;
  expect(dragon.previousElementSibling).toBe(planet);
  finishAnimation(dragon.querySelector('svg')!, 'fly-over-cologne');
  finishAnimation(dragon, 'glide-over-river');
  expect(dragon).toBeInTheDocument();
  finishAnimation(dragon, 'fly-over-cologne');
  expect(dragon).not.toBeInTheDocument();
  expect(constellation).toHaveAttribute('data-flying', 'false');
  expect(summon).toHaveAttribute('aria-disabled', 'false');
  expect(track?.querySelector('.planet')).toBe(planet);

  await user.click(screen.getByRole('button', { name: 'Pause sky animation' }));
  expect(summon).toHaveAttribute('aria-disabled', 'true');
  await user.click(summon);
  expect(track?.querySelector('.dragon-flight')).toBeNull();
});

it('lets a planet finish its crossing and the next one start while the dragon is flying', async () => {
  const { container } = render(<Sky labels={de.sky} />);
  const planet = await waitFor(() => {
    const world = container.querySelector('.planet');
    expect(world).toBeInTheDocument();
    return world!;
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Drachen fliegen lassen' })
  );
  const dragon = container.querySelector('.dragon-flight');
  finishAnimation(planet);
  expect(planet).not.toBeInTheDocument();
  expect(dragon).toBeInTheDocument();
  expect(dragon?.previousElementSibling).toHaveClass('planet');
});

it('shares unique visitors across sections and leaves several worlds between dragons', () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    const visit = createVisitorSequence();
    const sequence = Array.from({ length: 10 }, () => visit());
    expect(sequence[3]).toBe('dragon');
    expect(sequence[7]).toBe('dragon');
    const planets = sequence
      .filter((item) => item !== 'dragon')
      .map((item) => item.planet.name);
    expect(new Set(planets).size).toBe(8);
  } finally {
    random.mockRestore();
  }
});

it('prerenders both skies as decoration and keeps the intro separate', () => {
  const page = document.createElement('div');
  page.innerHTML = renderToStaticMarkup(
    <SkyMotionProvider>
      <Sky labels={de.sky} />
      <SectionSky scene="observatory" />
      <SectionSky scene="galaxy" />
      <SectionSky scene="lanterns" />
      <SectionSky scene="aurora" />
      <SectionSky scene="rhine" />
    </SkyMotionProvider>
  );
  expect(page.querySelector('.city-sky .night-scene')).toBeNull();
  expect(page.querySelectorAll('.observatory .telescope')).toHaveLength(1);
  expect(page.querySelector('canvas.aurora')).not.toHaveAttribute(
    'data-painted'
  );
  const sections = page.querySelectorAll('.section-sky');
  expect(sections).toHaveLength(5);
  for (const section of sections) {
    expect(section).toHaveAttribute('aria-hidden', 'true');
    expect(section.querySelector('.night-scene')).not.toBeEmptyDOMElement();
    expect(section.querySelector('.day-sky')).not.toBeEmptyDOMElement();
    expect(
      section.querySelector('a, button, [tabindex], .flight-path')
    ).toBeNull();
  }
});

it('holds the last aurora frame while paused or in daylight and stops on unmount', () => {
  vi.useFakeTimers();
  const clear = vi.fn();
  vi.stubGlobal(
    'CanvasRenderingContext2D',
    class {
      canvas = document.createElement('canvas');
      clearRect = clear;
      createLinearGradient = () => ({ addColorStop() {} });
      fillRect() {}
      resetTransform() {}
      transform() {}
      drawImage() {}
    }
  );
  const drawing = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(() => new CanvasRenderingContext2D());
  const scene = (daytime: boolean) => (
    <SkyMotionProvider daytime={daytime}>
      <Sky labels={de.sky} />
      <SectionSky scene="aurora" />
    </SkyMotionProvider>
  );
  const advance = () => act(() => vi.advanceTimersByTime(120));
  try {
    const { container, rerender, unmount } = render(scene(true));
    advance();
    expect(drawing).not.toHaveBeenCalled();
    rerender(scene(false));
    advance();
    expect(container.querySelector('.aurora')).toHaveAttribute('data-painted');
    expect(clear.mock.calls.length).toBeGreaterThan(1);
    fireEvent.click(screen.getByRole('button', { name: de.sky.pause }));
    clear.mockClear();
    advance();
    expect(clear).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: de.sky.resume }));
    advance();
    expect(clear).toHaveBeenCalled();
    rerender(scene(true));
    clear.mockClear();
    advance();
    expect(clear).not.toHaveBeenCalled();
    rerender(scene(false));
    unmount();
    clear.mockClear();
    advance();
    expect(clear).not.toHaveBeenCalled();
  } finally {
    drawing.mockRestore();
  }
});

it('only schedules a distant visitor in view and leaves a long pause between visits', () => {
  vi.useFakeTimers();
  let visible: (next: boolean) => void;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(update: (entries: { isIntersecting: boolean }[]) => void) {
        visible = (next) => update([{ isIntersecting: next }]);
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }
  );
  const { container } = render(
    <SkyMotionProvider>
      <SectionSky scene="observatory" />
    </SkyMotionProvider>
  );
  const scene = container.querySelector('.section-sky');
  const visitor = () => container.querySelector('.planet');
  const advance = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  expect(scene).toHaveAttribute('data-still', 'true');
  expect(scene?.querySelectorAll('.starlight span').length).toBeGreaterThan(0);
  expect(scene?.querySelector('.day-sky .cloud-bank')).toBeInTheDocument();
  expect(scene?.querySelector('.day-sky .day-flight')).toBeInTheDocument();
  expect(scene?.querySelector('.night-scene .observatory')).toBeInTheDocument();
  expect(scene?.querySelector('.rhine-bubbles')).toBeNull();
  act(() => visible(true));
  advance(4900);
  expect(visitor()).toBeNull();
  act(() => visible(false));
  advance(92000);
  expect(visitor()).toBeNull();
  act(() => visible(true));
  advance(12000);
  advance(20);
  const first = visitor()!;
  expect(first).toBeInTheDocument();
  act(() => visible(false));
  expect(scene).toHaveAttribute('data-still', 'true');
  act(() => visible(true));
  expect(visitor()).toBe(first);
  finishAnimation(first);
  expect(visitor()).toBeNull();
  advance(47900);
  expect(visitor()).toBeNull();
  advance(43000);
  advance(20);
  expect(visitor()).toBeInTheDocument();
});

it('cancels a pending visit at sunrise and keeps all planets out of daytime sections', () => {
  vi.useFakeTimers();
  const scene = (daytime: boolean) => (
    <SkyMotionProvider daytime={daytime}>
      <SectionSky scene="lanterns" />
    </SkyMotionProvider>
  );
  const { container, rerender } = render(scene(false));
  const advance = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  advance(40);
  advance(4200);
  rerender(scene(true));
  advance(120000);
  expect(container.querySelector('.flight-path')).toBeNull();
  rerender(scene(false));
  advance(12000);
  expect(container.querySelector('.flight-path')).toBeInTheDocument();
  rerender(scene(true));
  expect(container.querySelector('.flight-path')).toBeNull();
});

it('waits for a scroll towards projects even if the comet is in view on load', () => {
  vi.stubGlobal('scrollY', 0);
  let visible: (next: boolean) => void;
  const disconnect = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(update: (entries: { isIntersecting: boolean }[]) => void) {
        visible = (next) => update([{ isIntersecting: next }]);
      }
      observe = vi.fn();
      disconnect = disconnect;
    }
  );
  const { container, unmount } = render(<LogbookSketch motif="comet" />);
  const comet = container.querySelector('.comet');
  act(() => visible(true));
  expect(comet).toHaveAttribute('data-still', 'true');
  vi.stubGlobal('scrollY', 120);
  fireEvent.scroll(window);
  expect(comet).toHaveAttribute('data-still', 'false');
  act(() => visible(false));
  expect(comet).toHaveAttribute('data-still', 'true');
  act(() => visible(true));
  expect(comet).toHaveAttribute('data-still', 'false');
  vi.stubGlobal('scrollY', 0);
  fireEvent.scroll(window);
  expect(comet).toHaveAttribute('data-still', 'true');
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});

it('stops sketches and background visitors together when motion is reduced or paused', () => {
  vi.useFakeTimers();
  vi.stubGlobal('scrollY', 500);
  let reduce = true;
  const preference = new EventTarget();
  vi.stubGlobal('matchMedia', () =>
    Object.assign(preference, { matches: reduce })
  );
  const { container } = render(
    <SkyMotionProvider>
      <Sky labels={de.sky} />
      <SectionSky scene="aurora" />
      <LogbookSketch motif="route" />
      <LogbookSketch motif="comet" />
      <LogbookSketch motif="orbit" />
    </SkyMotionProvider>
  );
  const orbit = container.querySelector('.sketch.orbit');
  expect(orbit).toHaveAttribute('aria-hidden', 'true');
  expect(orbit?.querySelectorAll('path.ink')).toHaveLength(2);
  expect(orbit?.querySelector('.day-sketch.sun-cloud')).toBeInTheDocument();
  expect(
    container.querySelector('.comet .day-sketch.kite')
  ).toBeInTheDocument();
  expect(
    container.querySelector('.route .day-sketch.summit')
  ).toBeInTheDocument();
  expect(
    container.querySelector('.route .night-sketch[data-constellation="aries"]')
  ).toBeInTheDocument();
  expect(orbit?.querySelector('.satellite')).toBeInTheDocument();
  const scenes = container.querySelectorAll('.city-sky, .section-sky, .sketch');
  const checkRest = (still: boolean) => {
    expect(scenes).toHaveLength(5);
    for (const scene of scenes)
      expect(scene).toHaveAttribute('data-still', String(still));
  };
  act(() => {
    vi.advanceTimersByTime(20);
  });
  checkRest(true);
  act(() => {
    vi.advanceTimersByTime(20000);
  });
  expect(container.querySelector('.section-sky .flight-path')).toBeNull();
  reduce = false;
  act(() => {
    preference.dispatchEvent(new Event('change'));
  });
  checkRest(false);
  fireEvent.click(screen.getByRole('button', { name: /pausieren/ }));
  checkRest(true);
  act(() => {
    vi.advanceTimersByTime(20000);
  });
  expect(container.querySelector('.section-sky .flight-path')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /fortsetzen/ }));
  checkRest(false);
});

it('only advances on a completed flight and varies direction, height and timing', async () => {
  const { container } = render(<Sky labels={de.sky} />);
  const planet = () => container.querySelector<HTMLElement>('.planet')!;
  await waitFor(() => expect(planet()).toBeInTheDocument());
  const initial = planet();
  finishAnimation(initial, 'altitude');
  finishAnimation(initial.querySelector('.globe')!, 'crossing');
  expect(planet()).toBe(initial);
  const random = vi.spyOn(Math, 'random');
  try {
    random.mockReturnValue(0.1);
    finishAnimation(initial);
    const first = planet().style;
    random.mockReturnValue(0.9);
    finishAnimation(planet());
    const second = planet().style;
    expect(first.animationDirection).toBe('normal');
    expect(second.animationDirection).toBe('reverse');
    for (const key of [
      '--left',
      '--right',
      '--horizon',
      '--duration',
      '--delay',
    ]) {
      expect(first.getPropertyValue(key)).not.toBe(
        second.getPropertyValue(key)
      );
    }
  } finally {
    random.mockRestore();
  }
});

it.each(['intro', 'sections'])(
  'staggers the highlights in the %s independently from the traveling planet',
  (area) => {
    const { container } = render(
      area === 'intro' ? (
        <Sky labels={de.sky} />
      ) : (
        <SectionSky scene="lanterns" />
      )
    );
    const stars = Array.from(
      container.querySelectorAll<HTMLElement>('.starlight span')
    );
    expect(
      new Set(stars.map((star) => star.style.animationDelay)).size
    ).toBeGreaterThan(5);
    expect(
      new Set(stars.map((star) => star.style.animationDuration)).size
    ).toBeGreaterThan(5);
    expect(container.querySelector('.planet .starlight')).toBeNull();
  }
);

it('suspends the scenery outside the viewport and keeps a manual pause on return', async () => {
  const user = userEvent.setup();
  const disconnect = vi.fn();
  let visible: (next: boolean) => void;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(update: (entries: { isIntersecting: boolean }[]) => void) {
        visible = (next) => update([{ isIntersecting: next }]);
      }
      observe = vi.fn();
      disconnect = disconnect;
    }
  );
  const { container, unmount } = render(
    <SkyMotionProvider>
      <Sky labels={de.sky} />
    </SkyMotionProvider>
  );
  const sky = container.querySelector('.city-sky');
  expect(sky).toHaveAttribute('aria-hidden', 'true');
  expect(sky).toHaveAttribute('data-still', 'false');
  expect(sky).not.toHaveAttribute('data-offscreen');
  act(() => visible(false));
  expect(sky).toHaveAttribute('data-still', 'true');
  expect(sky).toHaveAttribute('data-offscreen', 'true');
  act(() => visible(true));
  expect(sky).toHaveAttribute('data-still', 'false');
  await user.click(screen.getByRole('button', { name: /pausieren/ }));
  expect(sky).not.toHaveAttribute('data-offscreen');
  act(() => visible(false));
  act(() => visible(true));
  expect(sky).toHaveAttribute('data-still', 'true');
  expect(sky).not.toHaveAttribute('data-offscreen');
  await user.click(screen.getByRole('button', { name: /fortsetzen/ }));
  expect(sky).toHaveAttribute('data-still', 'false');
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});

it('shares the small wordmark with independent daylight filters for header and signature', () => {
  const { container } = render(
    <>
      <Wordmark />
      <Wordmark />
    </>
  );
  const images = Array.from(container.querySelectorAll('svg image'));
  expect(images).toHaveLength(2);
  expect(
    new Set(images.map((image) => image.getAttribute('filter'))).size
  ).toBe(2);
  for (const image of images) {
    expect(image).toHaveAttribute('href', '/images/display/wordmark.webp');
    expect(image.getAttribute('filter')).toBe(
      `url(#${image.closest('svg')?.querySelector('filter')?.id})`
    );
  }
});
