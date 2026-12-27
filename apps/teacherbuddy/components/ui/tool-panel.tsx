import type { ComponentProps } from 'react';

import { cn } from '@bubbles/ui/lib/utils';
import { Card } from '@bubbles/ui/shadcn/card';

/** Classroom controls share the page gutter. Reserve tinted surfaces for the results. */
export function ToolPanel({
  className,
  ...props
}: ComponentProps<typeof Card>) {
  return (
    <Card
      {...props}
      className={cn(
        '@container/tool min-w-0 gap-5 rounded-none bg-transparent py-0 ring-0 *:px-0 md:gap-6',
        className
      )}
    />
  );
}
