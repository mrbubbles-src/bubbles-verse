import 'server-only';

import { checkDashboardAccess } from '@/lib/auth/session';
import { dashboardOrigin } from '@/lib/project-texts/access';

import { projectStage } from '@bubbles/website-content/sync';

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
