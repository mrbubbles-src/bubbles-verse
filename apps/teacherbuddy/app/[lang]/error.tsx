'use client';

import { useEffect } from 'react';

import Link from 'next/link';

import { Button } from '@bubbles/ui/shadcn/button';

import { useCopy } from '@/i18n/client';

/**
 * Renders the root error boundary fallback for runtime failures.
 * Receives the thrown error and a reset callback to retry rendering.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t, href } = useCopy();

  useEffect(() => {
    // Keep for debugging in case a runtime error occurs in production.
    console.error('TeacherBuddy error boundary:', error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 py-12">
      <div>
        <p className="text-sm font-semibold tracking-[0.2em] text-muted-foreground uppercase">
          {t('Something went wrong')}
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">
          {t("We couldn't load this page.")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            'Try again, or return to the dashboard and pick a different workflow.'
          )}
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button onClick={reset} className="sm:min-w-32">
          {t('Try Again')}
        </Button>
        <Button
          variant="secondary"
          className="sm:min-w-32"
          render={<Link href={href()} />}>
          {t('Dashboard')}
        </Button>
      </div>
    </div>
  );
}
