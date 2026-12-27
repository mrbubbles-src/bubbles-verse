'use client';

import { useEffect } from 'react';

import Link from 'next/link';

import {
  AlertCircleIcon,
  ArrowLeft01Icon,
  HugeiconsIcon,
  Rotate01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';

import { DashboardRouteState } from '@/components/dashboard-route-state';
import { useCopy } from '@/i18n/client';

type DashboardErrorPageProps = {
  error: Error & {
    digest?: string;
  };
  retry(): void;
};

/**
 * Renders the dashboard route-group error boundary fallback.
 *
 * It logs the received route error in development and gives users a direct
 * retry path plus clear navigation back into the stable dashboard areas.
 *
 * @param props - Route error payload plus Next.js retry callback.
 * @returns Full-page dashboard error surface.
 */
export default function DashboardErrorPage({
  error,
  retry,
}: DashboardErrorPageProps) {
  const { t, href } = useCopy();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <DashboardRouteState
      title={t('Bereich konnte nicht geladen werden')}
      description={t('Versuche es erneut oder öffne die Startseite.')}
      tone="danger"
      visual={<HugeiconsIcon icon={AlertCircleIcon} strokeWidth={2} />}
      actions={
        <>
          <Button type="button" onClick={retry}>
            <HugeiconsIcon icon={Rotate01Icon} strokeWidth={2} />
            <span>{t('Erneut versuchen')}</span>
          </Button>
          <Button
            render={<Link href={href('/')} />}
            nativeButton={false}
            variant="outline">
            <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} />
            <span>{t('Zur Startseite')}</span>
          </Button>
        </>
      }
      details={
        error.digest && (
          <p>
            {t('Referenz:')} {error.digest}
          </p>
        )
      }
    />
  );
}
