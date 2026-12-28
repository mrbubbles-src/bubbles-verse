'use client';

import type { MouseEvent, ReactNode } from 'react';

import { useLayoutEffect } from 'react';

import { ScrollArea } from '@bubbles/ui/shadcn/scroll-area';

import { useSkyScene } from '@/components/sky-motion';

/** Reveal newly opened details near the lower edge without ever scrolling the page.
 * The full panel height is available before its opening animation finishes.
 */
function revealDetails(event: MouseEvent<HTMLDivElement>) {
  const trigger =
    event.target instanceof Element
      ? event.target.closest('button[aria-expanded="false"]')
      : null;
  const viewport = trigger?.closest<HTMLElement>(
    '[data-slot="scroll-area-viewport"]'
  );
  if (!trigger || !viewport || !viewport.clientHeight) return;

  requestAnimationFrame(() => {
    const panelId = trigger.getAttribute('aria-controls');
    const panel = panelId && document.getElementById(panelId);
    if (!panel || !viewport.contains(panel)) return;

    const bounds = viewport.getBoundingClientRect();
    const space = trigger.getBoundingClientRect().top - bounds.top;
    const overflow =
      panel.getBoundingClientRect().top + panel.scrollHeight - bounds.bottom;
    const inset =
      parseFloat(getComputedStyle(viewport).scrollPaddingBlockEnd) || 0;
    const distance = Math.min(space - inset, overflow + inset);
    if (distance > 0) viewport.scrollBy({ top: distance });
  });
}

/** Size the window to at most three closed stations, including wrapped summaries.
 * Watching just the summaries keeps disclosure animations out of the measurement.
 */
export function CareerViewport({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  const { ref: root, still } = useSkyScene<HTMLDivElement>();

  useLayoutEffect(() => {
    const area = root.current;
    if (!area) return;
    const summaries = Array.from(
      area.querySelectorAll('[data-career-summary]')
    ).slice(0, 3);

    const measure = () => {
      const height = summaries.reduce(
        (sum, item) => sum + item.getBoundingClientRect().height,
        0
      );
      if (height > 0)
        area.style.setProperty('--career-fold', `${Math.ceil(height)}px`);
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    // Resizing the parent during the summary notification would invalidate
    // the scroll area's own ResizeObserver in the same delivery cycle.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    for (const summary of summaries)
      observer.observe(summary, { box: 'border-box' });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [children, root]);

  return (
    <ScrollArea
      ref={root}
      data-still={still}
      className={className}
      onClickCapture={revealDetails}
      viewportProps={{ role: 'group', 'aria-label': label }}>
      {children}
    </ScrollArea>
  );
}
