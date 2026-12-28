import {
  canManageDashboardVault,
  toDashboardAccessRole,
} from '@/lib/account/dashboard-access.shared';
import { requireDashboardSession } from '@/lib/auth/session';
import {
  buildDashboardQuickActions,
  getDashboardHomeModel,
} from '@/lib/dashboard/home';
import { ownerUsageRuntime } from '@/lib/project-texts/access';

import { Suspense } from 'react';

import { headers } from 'next/headers';

import { DashboardHome } from '@/components/home/dashboard-home';
import DashboardLoading from './loading';

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <AuthorizedHome />
    </Suspense>
  );
}

async function AuthorizedHome() {
  const [session, requestHeaders] = await Promise.all([
    requireDashboardSession(),
    headers(),
  ]);
  const role = toDashboardAccessRole(session.accessEntry.userRole);
  const showUsage = !!ownerUsageRuntime(session, requestHeaders);
  const model = getDashboardHomeModel(session, showUsage);
  if (!canManageDashboardVault(role))
    return <DashboardHome model={await model} />;

  // Only after authorization, let managers navigate while their work queues load.
  return (
    <Suspense
      fallback={
        <DashboardHome
          loading
          model={{
            canManageVault: true,
            quickActions: buildDashboardQuickActions({ role, showUsage }),
          }}
        />
      }>
      <HomeDetails model={model} />
    </Suspense>
  );
}

async function HomeDetails({
  model,
}: {
  model: ReturnType<typeof getDashboardHomeModel>;
}) {
  return <DashboardHome model={await model} />;
}
