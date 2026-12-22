import 'server-only';

import { timingSafeEqual } from 'node:crypto';

import type { ProjectStage } from './projects';

export function projectStage(env: NodeJS.ProcessEnv): ProjectStage | null {
  if (env.WEBSITE_PROJECTS_ENABLED !== '1') return null;
  if (
    env.NODE_ENV === 'development' &&
    !env.VERCEL &&
    !env.VERCEL_ENV &&
    !env.VERCEL_TARGET_ENV &&
    !env.VERCEL_URL
  )
    return 'development';
  if (
    env.NODE_ENV === 'production' &&
    env.VERCEL === '1' &&
    env.VERCEL_ENV === 'production' &&
    (!env.VERCEL_TARGET_ENV || env.VERCEL_TARGET_ENV === 'production')
  )
    return 'production';
  return null;
}

export function acceptsProjectSync(
  request: Request,
  stage: ProjectStage,
  secret?: string
) {
  if (
    !secret ||
    secret.length < 32 ||
    request.headers.get('x-website-stage') !== stage
  )
    return false;
  const supplied = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from('Bearer ' + secret);
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}

/** Server-to-server only. Endpoints, credentials and stage are never selected by a visitor. */
export async function syncProjects(
  stage: ProjectStage,
  peer: string | undefined,
  secret: string | undefined,
  action: 'de' | 'en' | 'refresh'
) {
  const url = URL.parse(peer ?? '');
  if (!url || url.origin !== peer || !secret || secret.length < 32)
    throw new Error('Missing website sync settings');
  const refreshing = action === 'refresh';
  const local = refreshing
    ? 'http://website.mrbubbles.test:3000'
    : 'http://dashboard.mrbubbles.test:3004';
  if (
    stage === 'development' ? url.origin !== local : url.protocol !== 'https:'
  )
    throw new Error('Unexpected website sync target');
  const response = await fetch(
    url.origin +
      (refreshing
        ? '/api/projects/revalidate'
        : '/api/website/projects?lang=' + action),
    {
      method: refreshing ? 'POST' : 'GET',
      headers: { authorization: 'Bearer ' + secret, 'x-website-stage': stage },
      signal: AbortSignal.timeout(6000),
      redirect: 'error',
      cache: 'no-store',
    }
  );
  if (!response.ok) throw new Error('Website sync failed');
  return response;
}
