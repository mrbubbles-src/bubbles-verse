import {
  dashboardProjectStage,
  projectAccess,
  projectReply,
  readWebsiteEdit,
  refreshWebsite,
} from '@/lib/website-projects/access';
import { editProject } from '@/lib/website-projects/contract';
import {
  changeProject,
  ProjectError,
  publishedWebsite,
} from '@/lib/website-projects/store';

import { acceptsProjectSync } from '@bubbles/website-content/sync';

/** Only the paired Website can request the public projection for its runtime. */
export async function GET(request: Request) {
  const stage = dashboardProjectStage(request.headers);
  if (
    !stage ||
    !acceptsProjectSync(request, stage, process.env.WEBSITE_SYNC_SECRET)
  )
    return projectReply({}, 403);
  const language = new URL(request.url).searchParams.get('lang');
  if (language !== 'de' && language !== 'en') return projectReply({}, 400);
  try {
    return projectReply({
      language,
      stage,
      ...(await publishedWebsite(stage, language)),
    });
  } catch {
    return projectReply({}, 503);
  }
}

export async function POST(request: Request) {
  try {
    const access = await projectAccess(request);
    if (access.status !== 200)
      return projectReply({ error: 'Zugriff verweigert.' }, access.status);
    const body = await readWebsiteEdit(request, 32768);
    const refresh = () => refreshWebsite(access.stage);
    if (
      body &&
      typeof body === 'object' &&
      'action' in body &&
      body.action === 'refresh' &&
      Object.keys(body).length === 1
    ) {
      await refresh();
      return projectReply({ refreshed: true });
    }
    const parsed = editProject.safeParse(body);
    if (!parsed.success)
      return projectReply(
        { error: 'Prüfe den Titel, die Texte und die beiden Links.' },
        400
      );
    const record = await changeProject(
      access.stage,
      access.session,
      parsed.data
    );
    if (parsed.data.action === 'publish' || parsed.data.action === 'withdraw') {
      const refreshed = await refresh().then(
        () => true,
        () => false
      );
      return projectReply({ record, refreshPending: !refreshed });
    }
    return projectReply({ record });
  } catch (error) {
    if (error instanceof ProjectError)
      return projectReply({ error: error.message }, error.status);
    return projectReply(
      {
        error:
          'Der Projektbereich ist gerade nicht erreichbar. Deine Eingaben bleiben im Tab.',
      },
      503
    );
  }
}
