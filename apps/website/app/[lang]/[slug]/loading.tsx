import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

/** Keeps the navigation placeholder language-neutral while Next resolves the destination URL. */
export default function Loading() {
  return (
    <div className="wrap" aria-busy="true" aria-hidden="true">
      <div className="flex h-[var(--bar-height)] items-center justify-between">
        <Skeleton className="h-10 w-40 motion-reduce:animate-none" />
        <Skeleton className="h-6 w-20 motion-reduce:animate-none" />
      </div>
      <div className="mt-14 grid max-w-lg gap-5">
        <Skeleton className="h-14 w-2/3 motion-reduce:animate-none" />
        <Skeleton className="h-5 motion-reduce:animate-none" />
        <Skeleton className="h-5 w-4/5 motion-reduce:animate-none" />
      </div>
    </div>
  );
}
