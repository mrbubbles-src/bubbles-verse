import Link from 'next/link';

import {
  ArrowLeft01Icon,
  BookOpen02Icon,
  Home01Icon,
  HugeiconsIcon,
} from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';

import { DashboardRouteState } from '@/components/dashboard-route-state';
import { getCopy } from '@/i18n/server';

/**
 * Renders the dashboard-local not-found surface for missing protected routes.
 *
 * Use this for unknown dashboard paths and route-level `notFound()` cases so
 * users can quickly return to the main home or editorial list views.
 *
 * @returns Full-page dashboard 404 surface inside the shared shell.
 */
export default async function DashboardNotFoundPage() {
  const { t, href } = await getCopy();

  return (
    <DashboardRouteState
      status="404"
      title={t('Seite nicht gefunden')}
      description={t(
        'Prüfe den Link oder öffne den Bereich über die Seitenleiste.'
      )}
      visual={<HugeiconsIcon icon={BookOpen02Icon} strokeWidth={2} />}
      actions={
        <>
          <Button render={<Link href={href('/')} />} nativeButton={false}>
            <HugeiconsIcon icon={Home01Icon} strokeWidth={2} />
            <span>{t('Zum Dashboard')}</span>
          </Button>
          <Button
            render={<Link href={href('/vault/entries')} />}
            nativeButton={false}
            variant="outline">
            <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} />
            <span>{t('Zu den Einträgen')}</span>
          </Button>
        </>
      }
    />
  );
}
