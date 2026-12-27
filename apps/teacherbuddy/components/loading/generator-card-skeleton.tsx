import { CardContent, CardHeader } from '@bubbles/ui/shadcn/card';
import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import { ToolPanel } from '@/components/ui/tool-panel';

/**
 * Displays loading placeholders for the random generator card layout.
 * Use while generator state hydrates on the client.
 */
export default function GeneratorCardSkeleton() {
  return (
    <ToolPanel>
      <CardHeader className="flex items-center justify-between gap-4">
        <Skeleton className="h-14 w-56 max-w-full" />
        <Skeleton className="h-5 w-20" />
      </CardHeader>
      <CardContent className="flex flex-col gap-4 lg:text-base/relaxed">
        <div className="flex h-[160px] flex-col justify-center rounded-xs bg-card px-4 py-6 text-center">
          <Skeleton className="mx-auto h-3 w-32" />
          <Skeleton className="mx-auto mt-3 h-6 w-48 max-w-full" />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Skeleton className="h-7 w-full sm:min-w-32" />
          <Skeleton className="h-7 w-full sm:min-w-32" />
        </div>
      </CardContent>
    </ToolPanel>
  );
}
