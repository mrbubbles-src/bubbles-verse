import {
  dashboardProjectStage,
  projectAccess,
  projectReply,
} from '@/lib/website-projects/access';
import { editProject } from '@/lib/website-projects/contract';
import {
  changeProject,
  ProjectError,
  publishedProjects,
} from '@/lib/website-projects/store';

import {
  acceptsProjectSync,
  syncProjects,
} from '@bubbles/website-content/sync';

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
      projects: await publishedProjects(stage, language),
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
    if (
      request.headers.get('content-type')?.split(';')[0] !==
        'application/json' ||
      Number(request.headers.get('content-length')) > 32768
    )
      return projectReply({ error: 'Ungültige Projektdaten.' }, 400);
    const body = await request.json().catch(() => null);
    const refresh = async () =>
      syncProjects(
        access.stage,
        process.env.WEBSITE_ORIGIN,
        process.env.WEBSITE_SYNC_SECRET,
        'refresh'
      );
    if (body?.action === 'refresh' && Object.keys(body).length === 1) {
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
