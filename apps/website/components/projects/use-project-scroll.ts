'use client';

import { useEffect, useRef } from 'react';

/** Each touch or momentum scroll replaces the previous reading pause. */
function scheduleResume(resume: () => void) {
  const timer = window.setTimeout(resume, 3000);
  return () => window.clearTimeout(timer);
}

/** Drive the native scroll position so a swipe can take over at any point in the loop. */
export function useProjectScroll(duration: number, paused: boolean) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    const viewport = root?.querySelector<HTMLElement>(
      '[data-slot="scroll-area-viewport"]'
    );
    const copy = root?.querySelector<HTMLElement>(
      '.project-track > [aria-hidden]'
    );
    if (
      !root ||
      !viewport ||
      !copy ||
      paused ||
      typeof ResizeObserver === 'undefined' ||
      typeof IntersectionObserver === 'undefined'
    )
      return;

    const events = new AbortController();
    const { signal } = events;
    let visible = false;
    let held = false;
    let frame = 0;
    let cancelResume: (() => void) | undefined;

    const sync = () => {
      // Disconnecting an observer does not discard an already queued entry.
      if (signal.aborted) return;
      cancelAnimationFrame(frame);
      if (
        !visible ||
        held ||
        cancelResume ||
        document.hidden ||
        !copy.offsetWidth
      )
        return;
      // The copy fills exactly one viewport. On desktop CSS handles the
      // animation inside a clipped row, leaving no native overflow.
      const distance = viewport.scrollWidth - viewport.clientWidth;
      if (distance <= 0) return;

      const start = performance.now();
      const origin = viewport.scrollLeft;
      // Calculate from elapsed time so rounded scroll positions don't lose progress.
      const advance = (now: number) => {
        const progress = Math.max(0, now - start) / (duration * 1000);
        viewport.scrollLeft = (origin + progress * distance) % distance;
        frame = requestAnimationFrame(advance);
      };
      frame = requestAnimationFrame(advance);
    };

    function hold() {
      held = true;
      cancelAnimationFrame(frame);
      cancelResume?.();
      cancelResume = undefined;
    }

    function release() {
      held = false;
      cancelAnimationFrame(frame);
      cancelResume?.();
      cancelResume = scheduleResume(() => {
        cancelResume = undefined;
        sync();
      });
    }

    const options = { passive: true, signal };
    root.addEventListener('touchstart', hold, options);
    root.addEventListener('touchend', release, options);
    root.addEventListener('touchcancel', release, options);
    root.addEventListener(
      'wheel',
      (event) => {
        if (!held && event.deltaX) release();
      },
      options
    );
    // Touch browsers also synthesize mouse events after a tap.
    root.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'mouse') hold();
      },
      options
    );
    root.addEventListener(
      'pointerleave',
      (event) => {
        if (event.pointerType === 'mouse') release();
      },
      options
    );
    // Let inertial scrolling finish before starting the reading pause.
    viewport.addEventListener(
      'scroll',
      () => {
        if (cancelResume) release();
      },
      options
    );
    document.addEventListener('visibilitychange', sync, options);

    const size = new ResizeObserver(sync);
    size.observe(copy);
    size.observe(viewport);
    const view = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      sync();
    });
    view.observe(root);
    return () => {
      events.abort();
      view.disconnect();
      size.disconnect();
      cancelAnimationFrame(frame);
      cancelResume?.();
    };
  }, [duration, paused]);

  return ref;
}
