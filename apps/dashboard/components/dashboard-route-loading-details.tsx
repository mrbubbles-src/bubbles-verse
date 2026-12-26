import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

type Layout = 'shell' | 'list' | 'projects' | 'website' | 'profile' | 'usage';

function Rows() {
  return (
    <div className="divide-y divide-border/60">
      {['w-1/3', 'w-1/2', 'w-2/5', 'w-1/4'].map((width) => (
        <div key={width} className="flex items-center gap-4 py-5">
          <Skeleton className="size-12 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-3">
            <Skeleton className={`h-5 ${width}`} />
            <Skeleton className="h-4 w-4/5 max-w-lg" />
          </div>
          <Skeleton className="hidden h-6 w-20 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

function Content({ layout }: { layout: Layout }) {
  const website = layout === 'projects' || layout === 'website';
  return (
    <div
      className={
        website ? 'mx-auto max-w-7xl space-y-9 pb-12' : 'space-y-8 py-4 lg:py-8'
      }>
      <div className="flex flex-wrap items-center gap-4">
        {website && <Skeleton className="size-14 rounded-full sm:size-20" />}
        <div className="flex-1 space-y-2">
          <Skeleton className="h-8 w-40 max-w-full sm:h-10 sm:w-56" />
          {website && <Skeleton className="h-4 w-48 max-w-full" />}
        </div>
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>
      {layout === 'projects' && (
        <div className="space-y-4">
          <Skeleton className="h-7 w-36" />
          <div className="grid gap-x-4 gap-y-7 min-[370px]:grid-cols-2 lg:gap-x-6 xl:grid-cols-4">
            {[1, 2, 3, 4].map((slot) => (
              <div key={slot} className="space-y-3">
                <Skeleton className="aspect-2/1 rounded-xl" />
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ))}
          </div>
        </div>
      )}
      {layout === 'profile' ? (
        <div className="flex flex-col gap-6 border-t border-border/50 pt-6 sm:flex-row">
          <Skeleton className="size-20 rounded-full sm:size-24" />
          <div className="max-w-3xl flex-1 space-y-4">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-5" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
      ) : (
        <>
          {layout === 'usage' && <Skeleton className="h-48 rounded-xl" />}
          <Rows />
        </>
      )}
    </div>
  );
}

/** A neutral shell avoids revealing any user data or role-specific actions while access is pending. */
export function DashboardRouteLoadingDetails({
  message,
  layout = 'list',
}: {
  message: string;
  layout?: Layout;
}) {
  return (
    <>
      <span role="status" className="sr-only">
        {message}
      </span>
      <div aria-hidden="true" className="w-full min-w-0">
        {layout === 'shell' ? (
          <div className="flex min-h-dvh">
            <div className="hidden w-64 shrink-0 space-y-6 border-r border-border/50 bg-sidebar p-5 md:block">
              <Skeleton className="mb-12 h-10 w-4/5" />
              {['w-2/3', 'w-3/4', 'w-1/2', 'w-4/5'].map((width) => (
                <Skeleton key={width} className={`h-5 ${width}`} />
              ))}
            </div>
            <div className="dashboard-shell-content min-w-0 flex-1">
              <div className="flex items-center justify-between gap-6 border-b border-border/35 px-4 py-3 lg:px-7">
                <Skeleton className="size-11 shrink-0 rounded-full" />
                <Skeleton className="h-8 w-full max-w-sm" />
                <Skeleton className="size-10 shrink-0 rounded-full" />
              </div>
              <div className="dashboard-main">
                <Content layout="shell" />
              </div>
            </div>
          </div>
        ) : (
          <Content layout={layout} />
        )}
      </div>
    </>
  );
}
