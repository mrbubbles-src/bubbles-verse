'use client';

import type { BubblesAppHeaderProps } from '@bubbles/ui/lib/bubbles-sidebar';

import { cn } from '@bubbles/ui/lib/utils';
import { Separator } from '@bubbles/ui/shadcn/separator';
import { SidebarTrigger } from '@bubbles/ui/shadcn/sidebar';

import { BubblesBreadcrumbs } from './bubbles-breadcrumbs';

/**
 * Renders the shared sticky app header with trigger, breadcrumbs, and optional
 * injected meta/actions so apps can extend the default shell without changing
 * the shared sidebar package itself.
 */
export function BubblesAppHeader({
  breadcrumbs,
  subtitle,
  subtitleAction,
  mobileTopActions,
  topActions,
  actions,
  classNames,
}: BubblesAppHeaderProps) {
  const hasBreadcrumbs = breadcrumbs && breadcrumbs.length > 0;
  const hasSubtitleRow = Boolean(
    subtitle || (!hasBreadcrumbs && subtitleAction)
  );

  return (
    <header
      className={cn(
        '@container/toolbar sticky top-0 z-30 shrink-0 bg-background/90 backdrop-blur-sm supports-[backdrop-filter]:bg-background/75',
        classNames?.root
      )}>
      <div
        className={cn(
          'flex flex-col gap-3 px-4 py-3 md:px-6 @3xl/toolbar:grid @3xl/toolbar:grid-cols-[minmax(0,1fr)_auto] @3xl/toolbar:items-center @3xl/toolbar:gap-6',
          topActions &&
            actions &&
            '@3xl/toolbar:grid-cols-[minmax(0,1fr)_auto_auto] @3xl/toolbar:gap-x-5',
          classNames?.inner
        )}>
        <div
          className={cn(
            'flex min-w-0 items-center justify-between gap-1 md:gap-4',
            topActions && '@3xl/toolbar:contents'
          )}>
          <div
            className={cn(
              'flex min-w-0 flex-1 items-center gap-1 sm:gap-3 md:gap-4',
              classNames?.leading
            )}>
            <div
              className={cn(
                'flex shrink-0 items-center gap-2 self-center',
                classNames?.triggerGroup
              )}>
              <SidebarTrigger
                size="icon"
                className="-ml-1 size-11 rounded-xs [&>svg]:size-6"
              />
              {hasBreadcrumbs ? (
                <Separator className="hidden sm:block" orientation="vertical" />
              ) : null}
            </div>

            <div className={cn('min-w-0 flex-1 space-y-1.5', classNames?.meta)}>
              {hasBreadcrumbs ? (
                <div className="flex min-w-0 items-center gap-1 sm:gap-2">
                  <div className="min-w-0 flex-1">
                    <BubblesBreadcrumbs
                      breadcrumbs={breadcrumbs}
                      className={classNames?.breadcrumbs}
                    />
                  </div>
                  {!subtitle && subtitleAction}
                </div>
              ) : null}

              {hasSubtitleRow ? (
                <div
                  className={cn(
                    'flex min-w-0 items-center gap-2.5 md:gap-3',
                    classNames?.subtitleRow
                  )}>
                  {subtitle ? (
                    <div
                      className={cn(
                        'text-wrap-pretty line-clamp-2 min-w-0 text-sm/relaxed text-muted-foreground md:line-clamp-1 md:text-base',
                        classNames?.subtitle
                      )}>
                      {subtitle}
                    </div>
                  ) : null}
                  {subtitleAction ? (
                    <div className={cn('shrink-0', classNames?.subtitleAction)}>
                      {subtitleAction}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {mobileTopActions ? (
            <div
              className={cn(
                'flex shrink-0 items-center gap-1 self-center @3xl/toolbar:hidden',
                classNames?.mobileTopActions
              )}>
              {mobileTopActions}
            </div>
          ) : null}
          {topActions ? (
            <div
              className={cn(
                'flex shrink-0 items-center gap-1 self-center @3xl/toolbar:order-last @3xl/toolbar:gap-2',
                classNames?.topActions
              )}>
              {topActions}
            </div>
          ) : null}
        </div>

        {actions ? (
          <div
            className={cn(
              'flex min-w-0 justify-center @3xl/toolbar:items-center @3xl/toolbar:justify-self-end',
              classNames?.actions
            )}>
            {actions}
          </div>
        ) : null}
      </div>
    </header>
  );
}
