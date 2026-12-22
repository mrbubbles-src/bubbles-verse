import 'server-only';

import type { Language } from '@/data/languages';
import type { WebsiteProject } from '@/data/projects';

import {
  publicProject,
  validProjectImage,
} from '@bubbles/website-content/projects';
import { projectStage, syncProjects } from '@bubbles/website-content/sync';

/** Only an unconfigured site uses bundled content. A published empty list is authoritative. */
export async function publishedProjects(
  language: Language
): Promise<WebsiteProject[] | undefined> {
  const stage = projectStage(process.env);
  if (!stage) {
    if (process.env.WEBSITE_PROJECTS_ENABLED === '1')
      throw new Error('Unavailable project stage');
    return;
  }
  const response = await syncProjects(
    stage,
    process.env.DASHBOARD_ORIGIN,
    process.env.WEBSITE_SYNC_SECRET,
    language
  );
  const data = await response.json();
  if (data?.stage !== stage || data?.language !== language)
    throw new Error('Project environment mismatch');
  const projects = publicProject.array().parse(data.projects);
  if (
    projects.some(
      (p) =>
        p.image &&
        !validProjectImage(
          p.image,
          stage,
          process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
        )
    )
  )
    throw new Error('Unexpected image host or project area');
  return projects;
}
