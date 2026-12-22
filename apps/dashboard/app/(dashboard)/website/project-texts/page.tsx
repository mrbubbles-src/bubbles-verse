import { requireOwnerSession } from '@/lib/auth/session';
import {
  ownerUsageRuntime,
  projectTextSources,
} from '@/lib/project-texts/access';
import { dashboardProjectStage } from '@/lib/website-projects/access';
import { listProjects } from '@/lib/website-projects/store';

import { Suspense } from 'react';

import { headers } from 'next/headers';

import { ProjectTextEditor } from '@/components/project-texts/editor';
import { ProjectWorkspace } from '@/components/website-projects/workspace';

export default function ProjectPage() {
  return (
    <Suspense fallback={<p role="status">Projekte werden geladen …</p>}>
      <OwnerProjects />
    </Suspense>
  );
}

/** Fetch only after a fresh owner check. This page never loads an API key or calls a model. */
async function OwnerProjects() {
  const session = await requireOwnerSession();
  const requestHeaders = await headers();
  const sources = projectTextSources(
    ownerUsageRuntime(session, requestHeaders)
  );
  const stage = dashboardProjectStage(requestHeaders);
  if (!stage) return <ProjectTextEditor sources={sources} />;
  const site = URL.parse(process.env.WEBSITE_ORIGIN ?? '');
  const ready =
    site &&
    site.origin === process.env.WEBSITE_ORIGIN &&
    (process.env.WEBSITE_SYNC_SECRET?.length ?? 0) >= 32 &&
    (stage === 'development'
      ? site.origin === 'http://website.mrbubbles.test:3000'
      : site.protocol === 'https:');
  if (!ready)
    return (
      <p role="alert">
        Prüfe die Website-Adresse und die Verbindung zwischen Dashboard und
        Website.
      </p>
    );
  const records = await listProjects(stage, session).catch(() => null);
  if (!records)
    return (
      <p role="alert">
        Die Projekte konnten nicht geladen werden. Lade die Seite erneut.
      </p>
    );
  return (
    <ProjectWorkspace
      sources={sources}
      initial={records}
      stage={stage}
      website={site.origin}
    />
  );
}
