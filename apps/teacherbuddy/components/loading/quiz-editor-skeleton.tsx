import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';
import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import { ToolPanel } from '@/components/ui/tool-panel';

/**
 * Renders one placeholder card matching the merged quiz builder form card.
 */
function BuilderPlaceholderCard() {
  return (
    <ToolPanel>
      <CardContent className="flex flex-col gap-3 lg:text-base/relaxed">
        <Skeleton className="h-7 w-full" />
        <Skeleton className="h-7 w-full" />
        <Skeleton className="h-7 w-5/12" />
        <Skeleton className="h-2.5 w-16" />
        <Skeleton className="h-7 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-7 w-6/12" />
        <Skeleton className="h-2.5 w-14" />
        <Skeleton className="h-7 w-full" />
        <Skeleton className="h-16 w-full" />
      </CardContent>
    </ToolPanel>
  );
}

/**
 * Displays loading placeholders for the quiz editor split layout.
 * Mirrors the editor and question table structure before hydration.
 */
export default function QuizEditorSkeleton() {
  return (
    <div className="grid items-start gap-(--page-gap) lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <BuilderPlaceholderCard />
      <ToolPanel>
        <CardHeader>
          <CardTitle className="lg:text-lg">
            <Skeleton className="h-4 w-28" />
          </CardTitle>
          <CardDescription className="lg:text-base/relaxed">
            <Skeleton className="h-3 w-48" />
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 lg:text-base/relaxed">
          {Array.from({ length: 7 }).map((_, index) => (
            <Skeleton key={index} className="h-5 w-full" />
          ))}
        </CardContent>
      </ToolPanel>
    </div>
  );
}
