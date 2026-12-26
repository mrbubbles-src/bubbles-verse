import { requireOwnerSession } from '@/lib/auth/session';
import {
  ownerUsageRuntime,
  projectTextSources,
} from '@/lib/project-texts/access';
import {
  dashboardProjectStage,
  websiteOrigin,
} from '@/lib/website-projects/access';
import { listSection } from '@/lib/website-sections/store';

import { Suspense } from 'react';

import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { section } from '@bubbles/website-content/sections';

import { DashboardRouteLoadingDetails } from '@/components/dashboard-route-loading-details';
import { SectionWorkspace } from '@/components/website-sections/workspace';
import { getCopy } from '@/i18n/server';

type Props = PageProps<'/[lang]/website/[section]'>;

export default async function WebsiteEditor({ params }: Props) {
  const { t } = await getCopy();

  return (
    <Suspense
      fallback={
        <DashboardRouteLoadingDetails
          layout="website"
          message={t('Inhalte werden geladen …')}
        />
      }>
      <OwnerSection params={params} />
    </Suspense>
  );
}

async function OwnerSection({ params }: Pick<Props, 'params'>) {
  const [{ t }, session, route, requestHeaders] = await Promise.all([
    getCopy(),
    requireOwnerSession(),
    params,
    headers(),
  ]);
  const target = section.safeParse(route.section);
  if (!target.success) notFound();
  const sources = projectTextSources(
    ownerUsageRuntime(session, requestHeaders)
  );
  const stage = dashboardProjectStage(requestHeaders);
  const website = stage && websiteOrigin(stage);
  if (!stage || !website)
    return (
      <p role="alert">
        {t(
          'Die Website ist in dieser Umgebung noch nicht mit dem Dashboard verbunden.'
        )}
      </p>
    );
  const records = await listSection(stage, session, target.data).catch(
    () => null
  );
  if (!records)
    return (
      <p role="alert">
        {t('Die Inhalte konnten nicht geladen werden. Lade die Seite erneut.')}
      </p>
    );
  return (
    <SectionWorkspace
      key={target.data}
      sources={sources}
      section={target.data}
      initial={records}
      stage={stage}
      website={website}
    />
  );
}
