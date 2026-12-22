import { requireOwnerSession } from '@/lib/auth/session';
import {
  ownerUsageRuntime,
  projectTextSources,
} from '@/lib/project-texts/access';

import { headers } from 'next/headers';

import { ProjectTextEditor } from '@/components/project-texts/editor';

/** Standalone workspace. This page never loads a token or calls a model on render. */
export default async function ProjectTextsPage() {
  const session = await requireOwnerSession();
  return (
    <ProjectTextEditor
      sources={projectTextSources(ownerUsageRuntime(session, await headers()))}
    />
  );
}
