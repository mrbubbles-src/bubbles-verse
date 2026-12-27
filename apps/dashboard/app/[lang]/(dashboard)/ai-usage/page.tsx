import { parseAllowance } from '@/lib/ai-usage/allowance';
import { loadUsageHistory } from '@/lib/ai-usage/store';
import { requireOwnerSession } from '@/lib/auth/session';

import { Suspense } from 'react';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { UsageOverview } from '@/components/ai-usage/overview';
import { DashboardRouteLoadingDetails } from '@/components/dashboard-route-loading-details';
import { getCopy } from '@/i18n/server';

/** Read server-side for this request only. No model or billing API calls here. */
export default async function AiUsagePage() {
  const { t } = await getCopy();

  return (
    <Suspense
      fallback={
        <DashboardRouteLoadingDetails
          layout="usage"
          message={t('Verbrauch wird geladen …')}
        />
      }>
      <UsageHistory />
    </Suspense>
  );
}

async function UsageHistory() {
  const [{ t, href }, session, requestHeaders] = await Promise.all([
    getCopy(),
    requireOwnerSession(),
    headers(),
  ]);
  const history = await loadUsageHistory(session, requestHeaders).catch(
    () => undefined
  );
  if (history === null) redirect(href());
  if (!history)
    return (
      <section role="alert" className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t('KI-Verbrauch')}</h1>
        <p>
          {t(
            'Der Verlauf konnte nicht geladen werden. Bitte versuche es später erneut.'
          )}
        </p>
      </section>
    );
  const allowance = parseAllowance(
    process.env.DASHBOARD_API_CREDIT_USD ?? '',
    process.env.DASHBOARD_API_RENEWAL_DAY ?? ''
  );
  return <UsageOverview history={history} allowance={allowance} />;
}
