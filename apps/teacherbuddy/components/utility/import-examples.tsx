import type { ReactNode } from 'react';

import { ArrowDown01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@bubbles/ui/shadcn/collapsible';

export function ImportExamples({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Collapsible>
      <CollapsibleTrigger
        type="button"
        className="group flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-xs px-2 text-left text-sm font-medium text-primary hover:text-(--link-hover)">
        {label}
        <HugeiconsIcon
          aria-hidden
          icon={ArrowDown01Icon}
          className="size-4 shrink-0 group-aria-expanded:rotate-180 motion-safe:transition-transform"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="min-w-0 space-y-3 pb-2 text-sm/relaxed text-muted-foreground [&_pre]:rounded-xs [&_pre]:bg-muted/40 [&_pre]:p-3 [&_pre]:text-xs/relaxed [&_pre]:wrap-anywhere [&_pre]:whitespace-pre-wrap [&_pre]:text-foreground">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
