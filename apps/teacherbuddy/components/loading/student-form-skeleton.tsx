import { CardContent } from '@bubbles/ui/shadcn/card';
import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import { ToolPanel } from '@/components/ui/tool-panel';

/**
 * Displays loading placeholders for the student add/import form.
 * Use while student state hydration is in progress.
 */
export default function StudentFormSkeleton() {
  return (
    <ToolPanel>
      <CardContent className="flex flex-col gap-4 lg:text-base/relaxed">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-full" />
            <Skeleton className="h-3 w-64" />
          </div>
          <Skeleton className="h-7 w-full sm:min-w-32" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-7 w-full" />
          <Skeleton className="h-3 w-56" />
        </div>
      </CardContent>
    </ToolPanel>
  );
}
