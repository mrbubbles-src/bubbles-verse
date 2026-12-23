import 'server-only';

import type { Language } from '@/data/languages';
import type { WebsiteContent } from '@/data/website-content';

import { parsePublication } from '@bubbles/website-content/sections';
import { projectStage, syncProjects } from '@bubbles/website-content/sync';

/** Only local development and tests without a feed use bundled content. A published empty list is authoritative. */
export async function publishedContent(
  language: Language
): Promise<WebsiteContent | undefined> {
  const stage = projectStage(process.env);
  if (!stage) {
    if (
      process.env.WEBSITE_PROJECTS_ENABLED === '1' ||
      process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.VERCEL_TARGET_ENV ||
      process.env.VERCEL_URL ||
      (process.env.NODE_ENV !== 'development' &&
        process.env.NODE_ENV !== 'test')
    ) {
      // A build without a data namespace is intentionally empty. Only a failed
      // request to a configured Dashboard needs the short outage retry window.
      return { projects: [], career: [], mascots: [] };
    }
    return;
  }
  const response = await syncProjects(
    stage,
    process.env.DASHBOARD_ORIGIN,
    process.env.WEBSITE_SYNC_SECRET,
    language
  );
  return parsePublication(
    await response.json(),
    stage,
    language,
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  );
}
