import { DashboardRouteLoadingDetails } from '@/components/dashboard-route-loading-details';
import { getCopy } from '@/i18n/server';

export default async function DashboardLoading() {
  const { t } = await getCopy();

  return <DashboardRouteLoadingDetails message={t('Dashboard lädt')} />;
}
