import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import { getCopy } from '@/i18n/server';

const VaultEntrySkeleton = async () => {
  const { t } = await getCopy();
  return (
    <div className="w-full min-w-0 p-2">
      <p className="mb-6 font-code text-sm text-muted-foreground" role="status">
        <span aria-hidden="true" className="text-primary">
          vaulty &gt;{' '}
        </span>
        {t('Bereite Ansicht vor…')}
        <span aria-hidden="true" className="motion-safe:animate-pulse">
          {' '}
          ▍
        </span>
      </p>
      <div aria-hidden="true" className="space-y-6">
        {/* Autor */}
        <div className="space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-32" />
        </div>

        {/* Divider */}
        <Skeleton className="h-0.5 bg-muted" />

        {/* Titel */}
        <Skeleton className="h-10 w-2/3 rounded-md" />

        {/* Einleitung */}
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="mb-6 h-4 w-2/3" />
        </div>

        {/* Lernziele */}
        <Skeleton className="mb-2 h-6 w-1/4" />
        <div className="mb-4 space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-2 w-2 rounded-full bg-muted" />
            <Skeleton className="h-4 w-full max-w-[260px]" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-2 w-2 rounded-full bg-muted" />
            <Skeleton className="h-4 w-full max-w-[220px]" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-2 w-2 rounded-full bg-muted" />
            <Skeleton className="h-4 w-full max-w-[280px]" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-2 w-2 rounded-full bg-muted" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>

        {/* Hinweisbox */}
        <Skeleton className="mb-8 h-16 w-full rounded-md" />

        {/* Inhaltsteil */}
        <Skeleton className="mb-2 h-6 w-1/3" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="mb-6 h-4 w-2/3" />
        </div>

        {/* Codeblock */}
        <Skeleton className="mb-2 h-6 w-1/3" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="mb-6 h-4 w-2/3" />
        </div>
        <Skeleton className="mb-8 h-32 w-full rounded" />

        {/* Footer */}
        <Skeleton className="mb-2 h-6 w-1/4" />
        <div className="mb-4 space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-2 w-2 rounded-full bg-muted" />
            <Skeleton className="h-4 w-full max-w-[260px]" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-2 w-2 rounded-full bg-muted" />
            <Skeleton className="h-4 w-full max-w-[220px]" />
          </div>
        </div>

        <div className="space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
    </div>
  );
};

export default VaultEntrySkeleton;
