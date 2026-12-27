import Link from 'next/link';

import {
  ArrowLeft01Icon,
  Home01Icon,
  HugeiconsIcon,
  Login01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';

import { DashboardRouteState } from '@/components/dashboard-route-state';
import { getCopy } from '@/i18n/server';

/**
 * Renders the app-wide 404 surface for unmatched dashboard URLs.
 *
 * This catches paths that never resolved into a dashboard route at all, while
 * route-local `notFound()` cases can still render the closer `(dashboard)`
 * fallback with the authenticated shell around it.
 *
 * @returns Global app 404 page inside the root dashboard layout.
 */
export default async function RootNotFoundPage() {
  const { t, href } = await getCopy();

  return (
    <main className="bubbles-frame flex min-h-dvh items-center py-(--page-start)">
      <DashboardRouteState
        status="404"
        title={t('Seite nicht gefunden')}
        description={t(
          'Prüfe den Link oder öffne das Dashboard über die Startseite.'
        )}
        visual={<HugeiconsIcon icon={Home01Icon} strokeWidth={2} />}
        actions={
          <>
            <Button
              render={<Link href={href('/login')} />}
              nativeButton={false}>
              <HugeiconsIcon icon={Login01Icon} strokeWidth={2} />
              <span>{t('Zum Login')}</span>
            </Button>
            <Button
              render={<Link href={href('/')} />}
              nativeButton={false}
              variant="outline">
              <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} />
              <span>{t('Zum Dashboard')}</span>
            </Button>
          </>
        }
      />
    </main>
  );
}
