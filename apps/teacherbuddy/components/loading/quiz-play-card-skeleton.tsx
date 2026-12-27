import { CardContent } from '@bubbles/ui/shadcn/card';
import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import { ToolPanel } from '@/components/ui/tool-panel';

/**
 * Displays loading placeholders for the quiz play interface.
 * Keeps page structure stable before client state is available.
 */
export default function QuizPlayCardSkeleton() {
  return (
    <ToolPanel>
      <CardContent className="flex flex-col gap-4 lg:text-base/relaxed">
        <div className="grid gap-4 @min-[32rem]/tool:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xs bg-card px-4 py-6">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-6 w-40" />
            <Skeleton className="mt-2 h-5 w-24 rounded-full" />
          </div>
          <div className="rounded-xs bg-card px-4 py-6">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-3 h-6 w-44" />
            <Skeleton className="mt-2 h-5 w-24 rounded-full" />
          </div>
        </div>
        <div className="rounded-xs bg-card p-4">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-2 h-4 w-64 max-w-full" />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Skeleton className="h-7 w-full sm:min-w-32" />
          <Skeleton className="h-7 w-full sm:min-w-32" />
          <Skeleton className="h-7 w-full sm:min-w-32" />
        </div>
      </CardContent>
    </ToolPanel>
  );
}
