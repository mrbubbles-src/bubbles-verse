import 'server-only';

import type { ProjectStage } from '@bubbles/website-content/projects';

import { checkDashboardAccess } from '@/lib/auth/session';
import { dashboardOrigin } from '@/lib/project-texts/access';

import { projectStage, syncProjects } from '@bubbles/website-content/sync';

export function dashboardProjectStage(headers: Pick<Headers, 'get'>) {
  const stage = projectStage(process.env);
  const origin = dashboardOrigin(headers);
  if (!stage || !origin) return null;
  if (stage === 'production')
    return origin.startsWith('https://') ? stage : null;
  const peer = headers.get('x-forwarded-for');
  if (peer && !['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(peer))
    return null;
  return origin === 'http://dashboard.mrbubbles.test:3004' ? stage : null;
}

export async function projectAccess(request: Request) {
  const stage = dashboardProjectStage(request.headers);
  if (
    !stage ||
    request.headers.get('origin') !== dashboardOrigin(request.headers)
  )
    return { status: 403 } as const;
  const access = await checkDashboardAccess();
  if (access.status !== 200) return { status: access.status };
  if (
    !access.session.accessEntry.dashboardAccess ||
    access.session.accessEntry.userRole !== 'owner'
  )
    return { status: 403 } as const;
  return { status: 200, stage, session: access.session } as const;
}

export function projectReply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export function refreshWebsite(stage: ProjectStage) {
  return syncProjects(
    stage,
    process.env.WEBSITE_ORIGIN,
    process.env.WEBSITE_SYNC_SECRET,
    'refresh'
  );
}

/** Bound the actual payload as well as Content-Length, including chunked requests. */
export async function readWebsiteEdit(request: Request, limit: number) {
  if (
    request.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
    Number(request.headers.get('content-length')) > limit
  )
    return null;
  const stream = request.body?.getReader();
  if (!stream) return null;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  let size = 0;
  try {
    while (true) {
      const { value, done } = await stream.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await stream.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } catch {
    return null;
  } finally {
    stream.releaseLock();
  }
}

export function websiteOrigin(stage: ProjectStage) {
  const site = URL.parse(process.env.WEBSITE_ORIGIN ?? '');
  const ready =
    site &&
    site.origin === process.env.WEBSITE_ORIGIN &&
    (process.env.WEBSITE_SYNC_SECRET?.length ?? 0) >= 32 &&
    (stage === 'development'
      ? site.origin === 'http://website.mrbubbles.test:3000'
      : site.protocol === 'https:');
  return ready ? site.origin : null;
}
