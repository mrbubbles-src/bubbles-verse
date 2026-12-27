import type { ReactNode, Ref } from 'react';

/** The breadcrumb names the page visually. Keep a focus target for editor return and screen readers. */
export function DashboardToolbar({
  title,
  headingRef,
  notice,
  children,
  actions,
}: {
  title: string;
  headingRef?: Ref<HTMLHeadingElement>;
  notice?: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="relative min-w-0">
      <h1
        className="sr-only scroll-mt-24"
        ref={headingRef}
        tabIndex={headingRef ? -1 : undefined}>
        {title}
      </h1>
      <div className="dashboard-list-actions">
        {(notice || children) && (
          <div className="min-w-0 text-sm text-muted-foreground">
            {notice ?? children}
          </div>
        )}
        {actions && (
          <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
            {actions}
          </div>
        )}
      </div>
      {notice && children && (
        <div className="mt-3 flex min-h-8 items-center text-sm text-muted-foreground">
          {children}
        </div>
      )}
    </header>
  );
}
