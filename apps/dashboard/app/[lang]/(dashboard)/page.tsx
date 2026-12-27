import { requireDashboardSession } from '@/lib/auth/session';
import { getDashboardHomeModel } from '@/lib/dashboard/home';
import { ownerUsageRuntime } from '@/lib/project-texts/access';

import { headers } from 'next/headers';

import { DashboardHome } from '@/components/home/dashboard-home';

export default async function DashboardPage() {
  const [session, requestHeaders] = await Promise.all([
    requireDashboardSession(),
    headers(),
  ]);
  const model = await getDashboardHomeModel(
    session,
    !!ownerUsageRuntime(session, requestHeaders)
  );
  return <DashboardHome model={model} />;
}
