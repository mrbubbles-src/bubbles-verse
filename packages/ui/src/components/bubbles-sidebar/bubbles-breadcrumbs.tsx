'use client';

import type { BubblesBreadcrumb } from '@bubbles/ui/lib/bubbles-sidebar';
import type { Route } from 'next';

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
    <Breadcrumb className="@container">
      <BreadcrumbList className={cn('text-sm md:text-base', className)}>
        {segments.map(({ breadcrumb, key }, index) => {
          const isLast = index === breadcrumbs.length - 1;

          return (
            <React.Fragment key={key}>
              <BreadcrumbItem
                className={
                  isLast ? 'min-w-0' : 'hidden @min-[23rem]:inline-flex'
                }>
                {isLast ? (
                  <BreadcrumbPage className="line-clamp-2 text-sm leading-5 font-semibold wrap-anywhere hyphens-auto whitespace-normal text-primary sm:text-base">
                    {breadcrumb.label}
                  </BreadcrumbPage>
                ) : breadcrumb.href ? (
                  <BreadcrumbLink
                    render={<Link href={breadcrumb.href as Route} />}
                    className="font-medium text-muted-foreground/80 hover:text-foreground">
                    {breadcrumb.label}
                  </BreadcrumbLink>
                ) : (
                  breadcrumb.label
                )}
              </BreadcrumbItem>
              {!isLast ? (
                <BreadcrumbSeparator className="hidden @min-[23rem]:inline-flex" />
              ) : null}
            </React.Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
