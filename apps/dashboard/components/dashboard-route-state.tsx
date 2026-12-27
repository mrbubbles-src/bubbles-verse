import type { ReactNode } from 'react';

import { cn } from '@bubbles/ui/lib/utils';

type DashboardRouteStateProps = {
  status?: string;
  title: string;
  description: string;
  visual: ReactNode;
  actions?: ReactNode;
  details?: ReactNode;
  tone?: 'default' | 'danger' | 'loading';
};

export function DashboardRouteState({
  actions,
  description,
  details,
  status,
  title,
  tone = 'default',
  visual,
}: DashboardRouteStateProps) {
  return (
    <section className="flex w-full max-w-2xl flex-col items-start gap-4">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'grid h-8 shrink-0 place-items-center sm:h-9 [&_svg]:size-6 sm:[&_svg]:size-7',
            tone === 'danger' ? 'text-destructive' : 'text-primary'
          )}>
          {visual}
        </span>
        <div className="text-2xl/8 font-semibold text-balance sm:text-3xl/9">
          {status && (
            <span className="mr-3 text-muted-foreground">{status}</span>
          )}
          <h1 className="inline">{title}</h1>
        </div>
      </div>
      <p className="text-base leading-relaxed text-pretty text-muted-foreground">
        {description}
      </p>
      {actions && (
        <div className="flex flex-wrap items-center gap-3">{actions}</div>
      )}
      {details && (
        <div className="max-w-full text-sm wrap-anywhere text-muted-foreground">
          {details}
        </div>
      )}
    </section>
  );
}
