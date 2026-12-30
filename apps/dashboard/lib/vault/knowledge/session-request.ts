import 'server-only';

import type { ApplicationStage } from '@bubbles/database-access/environment';
import type { z } from 'zod';

import { verifiedDashboardIdentity } from '@/lib/auth/session';
import { readBoundedJson } from '@/lib/http/bounded-json';
import { dashboardOrigin } from '@/lib/project-texts/access';

import { applicationStage } from '@bubbles/database-access/environment';

import type { KnowledgeSession } from './database';
import { knowledgeClient } from './database';
import { knowledgeFailure, knowledgeReply } from './responses';

const localHosts = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
  'dashboard.mrbubbles.test',
]);
const localPeers = new Set(['::1', '127.0.0.1', '::ffff:127.0.0.1']);

function sameOrigin(headers: Headers, stage: ApplicationStage) {
  const origin = dashboardOrigin(headers);
  const site = headers.get('sec-fetch-site');
  if (
    !origin ||
    headers.get('origin') !== origin ||
    (site && site !== 'same-origin')
  )
    return false;
  const configured = new URL(origin);
  if (stage === 'production') return configured.protocol === 'https:';
  const peer = headers.get('x-forwarded-for');
  return localHosts.has(configured.hostname) && (!peer || localPeers.has(peer));
}

/** Browser-only POST. Reject bearer credentials instead of trying an alternate identity. */
export async function knowledgeRequest<T>(
  request: Request,
  contract: z.ZodType<T>,
  run: (session: KnowledgeSession, input: T) => Promise<unknown>,
  limit = 16 * 1024
) {
  try {
    const stage = applicationStage(process.env);
    if (!stage || !process.env.VAULT_KNOWLEDGE_DATABASE_URL?.trim())
      return knowledgeReply({ error: 'not_found' }, 404);
    if (
      request.method !== 'POST' ||
      new URL(request.url).search ||
      request.headers.has('authorization') ||
      !sameOrigin(request.headers, stage)
    )
      return knowledgeReply({ error: 'forbidden' }, 403);
    const identity = await verifiedDashboardIdentity();
    if (identity.status !== 200)
      return knowledgeReply({ error: 'forbidden' }, identity.status);
    const command = contract.safeParse(await readBoundedJson(request, limit));
    if (!command.success) return knowledgeReply({ error: 'invalid' }, 400);
    const { userId, sessionId } = identity.principal;
    const session = {
      client: knowledgeClient(stage),
      stage,
      principal: { userId, sessionId },
    };
    return knowledgeReply(await run(session, command.data));
  } catch (error) {
    return knowledgeFailure(error);
  }
}
