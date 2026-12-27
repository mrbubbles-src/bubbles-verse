'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';

import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import MainWrapper from '@/components/global/main-wrapper';
import { useUiStore } from '@/hooks/use-ui-store';
import { useCopy } from '@/i18n/client';

export function ActivitySkeleton({ history = false }: { history?: boolean }) {
  const { t, href } = useCopy();
  return (
    <MainWrapper>
      <span className="sr-only [@media(scripting:none)]:hidden" role="status">
        {t('Loading activity from this device…')}
      </span>
      <noscript>
        <div className="space-y-4 py-8">
          <h1 className="font-heading text-3xl font-bold">It Counts</h1>
          <p>
            {t(
              'Track your movement and watch your level grow — one walk at a time.'
            )}
          </p>
          <p>
            {t('XP starts at 5 minutes.')}{' '}
            {t(
              'Daily cap: 5 XP at 30+ minutes. Multiple logs per day are aggregated.'
            )}
          </p>
          <p>
            {t(
              'Turn on JavaScript to see the activities stored in this browser.'
            )}
          </p>
          <Link className="underline" href={href('/about')}>
            {t('About It Counts')}
          </Link>
        </div>
      </noscript>
      <div
        aria-hidden="true"
        className="space-y-(--page-gap) [@media(scripting:none)]:hidden">
        {history ? (
          <>
            <Skeleton className="h-8 w-32" />
            <div className="space-y-5">
              <Skeleton className="h-5 w-28" />
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="flex items-center justify-between gap-5">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-5 w-14" />
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto max-w-xs space-y-3">
              <Skeleton className="mx-auto h-4 w-4/5" />
              <Skeleton className="mx-auto h-4 w-1/2" />
            </div>
            <div className="space-y-3">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-16 w-28" />
              <Skeleton className="h-2 rounded-full" />
              <div className="flex gap-2">
                <Skeleton className="h-6 w-24 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
            </div>
            <div className="space-y-3">
              <Skeleton className="h-3 w-24" />
              <div className="flex items-end justify-between gap-3">
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-6 w-28 rounded-full" />
              </div>
            </div>
            <div className="space-y-3">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-5 w-2/3" />
            </div>
            <div className="space-y-3">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-4" />
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </>
        )}
      </div>
    </MainWrapper>
  );
}

/** Local storage and the XP calculation must both finish before showing private totals. */
export function ActivitySnapshot({
  children,
  history,
}: {
  children: ReactNode;
  history?: boolean;
}) {
  const ready = useUiStore((state) => state.hydration === 'ready');
  return ready ? children : <ActivitySkeleton history={history} />;
}
