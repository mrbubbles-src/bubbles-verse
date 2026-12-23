import { type ComponentPropsWithoutRef } from 'react';

import { cn } from '@bubbles/ui/lib/utils';

interface MarqueeProps extends ComponentPropsWithoutRef<'div'> {
  /**
   * Optional CSS class name to apply custom styles
   */
  className?: string;
  /**
   * Whether to reverse the animation direction
   * @default false
   */
  reverse?: boolean;
  /**
   * Whether to pause the animation on hover
   * @default false
   */
  pauseOnHover?: boolean;
  /**
   * Content to be displayed in the marquee
   */
  children: React.ReactNode;
  /**
   * Optional pointer-accessible copies without IDs or tab stops.
   * Repeated content is inert unless these copies are supplied.
   */
  copies?: React.ReactNode;
  /**
   * Whether to animate vertically instead of horizontally
   * @default false
   */
  vertical?: boolean;
  /**
   * Number of times to repeat the content
   * @default 4
   */
  repeat?: number;
}

/** Loops a row or column while exposing only the original items to assistive technology. */
export function Marquee({
  className,
  reverse = false,
  pauseOnHover = false,
  children,
  copies,
  vertical = false,
  repeat = 4,
  ...props
}: MarqueeProps) {
  return (
    <div
      {...props}
      className={cn(
        'group flex gap-(--gap) overflow-hidden p-2 [--duration:40s] [--gap:1rem]',
        {
          'flex-row': !vertical,
          'flex-col': vertical,
        },
        className
      )}>
      {Array(repeat)
        .fill(0)
        .map((_, i) => (
          <div
            key={i}
            aria-hidden={i > 0 || undefined}
            inert={i > 0 && copies == null}
            className={cn(
              'flex shrink-0 justify-around gap-(--gap) motion-reduce:animate-none',
              {
                'animate-marquee flex-row': !vertical,
                'animate-marquee-vertical flex-col': vertical,
                'group-hover:[animation-play-state:paused]': pauseOnHover,
                '[animation-direction:reverse]': reverse,
              }
            )}>
            {i === 0 ? children : (copies ?? children)}
          </div>
        ))}
    </div>
  );
}
