'use client';

import type { ReactElement } from 'react';

import { useId, useState } from 'react';

import { HelpCircleIcon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

const popup =
  'max-h-[min(60svh,24rem)] max-w-[min(22rem,calc(100vw-2rem))] overflow-auto text-sm leading-relaxed whitespace-pre-line wrap-anywhere';

/** Check at interaction time, including after resizing, zooming and font loading. */
export function hasClippedText(trigger?: Element) {
  if (!trigger) return false;
  const labels = trigger.querySelectorAll(
    '[data-overflow-text],.truncate,.line-clamp-2,[data-slot="select-value"]'
  );
  return Array.from(labels.length ? labels : [trigger]).some(
    (el) =>
      el.clientWidth > 0 &&
      (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)
  );
}

/** The existing action is the trigger. No second button or tab stop inside a link. */
export function OverflowTooltip({
  children,
  text,
}: {
  children: ReactElement;
  text: string;
}) {
  const id = useId();
  return (
    <Tooltip
      onOpenChange={(open, details) => {
        if (open && !hasClippedText(details.trigger)) details.cancel();
      }}>
      <TooltipTrigger aria-describedby={id} delay={440} render={children} />
      <TooltipContent id={id} role="tooltip" className={popup}>
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

/** Additional help that can also be opened with a tap, without using native titles. */
export function HelpTip({
  label,
  children,
}: {
  label: string;
  children: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        delay={350}
        closeOnClick={false}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="inline-flex size-7 shrink-0 cursor-help items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <HugeiconsIcon
          icon={HelpCircleIcon}
          aria-hidden="true"
          className="size-4"
        />
      </TooltipTrigger>
      <TooltipContent id={id} role="tooltip" className={popup}>
        {children}
      </TooltipContent>
    </Tooltip>
  );
}
