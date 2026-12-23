import { parseAllowance } from '@/lib/ai-usage/allowance';
import { loadUsageHistory } from '@/lib/ai-usage/store';
import { requireOwnerSession } from '@/lib/auth/session';

import { Suspense } from 'react';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { UsageOverview } from '@/components/ai-usage/overview';

/** Read server-side for this request only. No model or billing API calls here. */
export default function AiUsagePage() {
  return (
    <Suspense fallback={<p role="status">Verbrauch wird geladen …</p>}>
      <UsageHistory />
    </Suspense>
  );
}

async function UsageHistory() {
  const session = await requireOwnerSession();
  const history = await loadUsageHistory(session, await headers()).catch(
    () => undefined
  );
  if (history === null) redirect('/');
  if (!history)
    return (
      <section role="alert" className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">KI-Verbrauch</h1>
        <p>
          Der Verlauf konnte nicht geladen werden. Bitte versuche es später
          erneut.
        </p>
      </section>
    );
  const allowance = parseAllowance(
    process.env.DASHBOARD_API_CREDIT_USD ?? '',
    process.env.DASHBOARD_API_RENEWAL_DAY ?? ''
  );
  return <UsageOverview history={history} allowance={allowance} />;
}
