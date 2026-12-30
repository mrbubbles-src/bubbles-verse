import 'server-only';

import type { z } from 'zod';

import { verifiedDashboardIdentity } from '@/lib/auth/session';
import { readBoundedJson } from '@/lib/http/bounded-json';

import { applicationStage } from '@bubbles/database-access/environment';

import type { KnowledgeSession } from './database';
import { loginUrl } from './access/login';
import { knowledgeClient } from './database';
import { trustedOrigin } from './origin';
import { knowledgeFailure, knowledgeReply } from './responses';

/** Browser-only POST. Reject bearer credentials instead of trying an alternate identity. */
export async function knowledgeRequest<T>(
  request: Request,
  contract: z.ZodType<T>,
  run: (session: KnowledgeSession, input: T) => Promise<unknown>,
  limit = 16 * 1024
) {
  try {
    const stage = applicationStage(process.env);
    if (!stage || !loginUrl('session'))
      return knowledgeReply({ error: 'not_found' }, 404);
    if (
      request.method !== 'POST' ||
      new URL(request.url).search ||
      request.headers.has('authorization') ||
      !trustedOrigin(request.headers, stage, 'browser')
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
