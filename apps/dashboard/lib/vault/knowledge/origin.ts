import 'server-only';

import type { ApplicationStage } from '@bubbles/database-access/environment';

import { dashboardOrigin } from '@/lib/project-texts/access';

const localHosts = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
  'dashboard.mrbubbles.test',
]);
const localPeers = new Set(['::1', '127.0.0.1', '::ffff:127.0.0.1']);

export function trustedOrigin(
  headers: Headers,
  stage: ApplicationStage,
  client: 'browser' | 'agent'
) {
  const origin = dashboardOrigin(headers);
  const site = headers.get('sec-fetch-site');
  if (
    !origin ||
    ((client === 'browser' || headers.has('origin')) &&
      headers.get('origin') !== origin) ||
    (site && site !== 'same-origin')
  )
    return false;
  const configured = new URL(origin);
  if (stage === 'production') return configured.protocol === 'https:';
  const peer = headers.get('x-forwarded-for');
  return localHosts.has(configured.hostname) && (!peer || localPeers.has(peer));
}
