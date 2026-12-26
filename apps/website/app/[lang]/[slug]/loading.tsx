import { lang } from 'next/root-params';

import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import { getDictionary, routeLanguage } from '@/i18n/dictionaries';

import '@/app/legal.css';
import '@/app/navigation.css';

/** Keep the legal document's proportions without waiting for any project data. */
export default async function Loading() {
  const { loading } = await getDictionary(routeLanguage(await lang()));
  return (
    <>
      <span className="sr-only" role="status">
        {loading}
      </span>
      <div className="wrap" aria-hidden="true">
        <div className="flex h-[var(--bar-height)] items-center justify-between gap-5">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-6 w-20" />
        </div>
        <div className="legal">
          <Skeleton className="h-5 w-32" />
          <div className="legal-heading">
            <div className="min-w-0 flex-1 space-y-4">
              <Skeleton className="h-11 max-w-lg sm:h-16" />
              <Skeleton className="h-5 w-3/5 max-w-sm" />
            </div>
            <div className="legal-orbit">
              <Skeleton className="aspect-square w-full rounded-full" />
            </div>
          </div>
          <div className="legal-columns max-[60rem]:grid-cols-1">
            <div className="legal-copy space-y-4">
              <Skeleton className="mb-6 h-7 w-2/5" />
              <Skeleton className="h-5" />
              <Skeleton className="h-5 w-5/6" />
              <Skeleton className="h-5 w-3/4" />
            </div>
            <Skeleton className="hidden h-36 rounded-lg min-[60rem]:block" />
          </div>
        </div>
      </div>
    </>
  );
}
