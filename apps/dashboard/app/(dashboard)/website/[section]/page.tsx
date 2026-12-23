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

import { SectionWorkspace } from '@/components/website-sections/workspace';

type Props = PageProps<'/website/[section]'>;

export default function WebsiteEditor({ params }: Props) {
  return (
    <Suspense fallback={<p role="status">Inhalte werden geladen …</p>}>
      <OwnerSection params={params} />
    </Suspense>
  );
}

async function OwnerSection({ params }: Pick<Props, 'params'>) {
  const session = await requireOwnerSession();
  const target = section.safeParse((await params).section);
  if (!target.success) notFound();
  const requestHeaders = await headers();
  const sources = projectTextSources(
    ownerUsageRuntime(session, requestHeaders)
  );
  const stage = dashboardProjectStage(requestHeaders);
  const website = stage && websiteOrigin(stage);
  if (!stage || !website)
    return (
      <p role="alert">
        Die Website ist in dieser Umgebung noch nicht mit dem Dashboard
        verbunden.
      </p>
    );
  const records = await listSection(stage, session, target.data).catch(
    () => null
  );
  if (!records)
    return (
      <p role="alert">
        Die Inhalte konnten nicht geladen werden. Lade die Seite erneut.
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
