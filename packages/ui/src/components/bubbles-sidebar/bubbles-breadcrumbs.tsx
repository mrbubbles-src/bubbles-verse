'use client';

import type { BubblesBreadcrumb } from '@bubbles/ui/lib/bubbles-sidebar';

import * as React from 'react';

import Link from 'next/link';

import { cn } from '@bubbles/ui/lib/utils';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@bubbles/ui/shadcn/breadcrumb';

type BubblesBreadcrumbsProps = {
  breadcrumbs: BubblesBreadcrumb[];
  className?: string;
};

/**
 * Renders shared breadcrumb data with the local shadcn breadcrumb primitives.
 */
export function BubblesBreadcrumbs({
  breadcrumbs,
  className,
}: BubblesBreadcrumbsProps) {
  if (!breadcrumbs.length) {
    return null;
  }

  // A text-only segment is identified by its trail, even if an ancestor has the same label.
  const segments = [];
  let trail = '';
  for (const breadcrumb of breadcrumbs) {
    trail += `/${breadcrumb.href ?? breadcrumb.label}`;
    segments.push({ breadcrumb, key: trail });
  }
  return (
    <Breadcrumb>
      <BreadcrumbList className={cn('text-sm md:text-base', className)}>
        {segments.map(({ breadcrumb, key }, index) => {
          const isLast = index === breadcrumbs.length - 1;

          return (
            <React.Fragment key={key}>
              <BreadcrumbItem>
                {isLast ? (
                  <BreadcrumbPage className="text-base font-semibold text-primary">
                    {breadcrumb.label}
                  </BreadcrumbPage>
                ) : breadcrumb.href ? (
                  <BreadcrumbLink
                    render={<Link href={breadcrumb.href} />}
                    className="font-medium text-muted-foreground/80 hover:text-foreground">
                    {breadcrumb.label}
                  </BreadcrumbLink>
                ) : (
                  breadcrumb.label
                )}
              </BreadcrumbItem>
              {!isLast ? <BreadcrumbSeparator /> : null}
            </React.Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
