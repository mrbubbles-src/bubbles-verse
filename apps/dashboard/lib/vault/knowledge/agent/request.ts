import 'server-only';

import { readBoundedJson } from '@/lib/http/bounded-json';

import { applicationStage } from '@bubbles/database-access/environment';

import type { KnowledgeContext } from '../database';
import { parseCredential } from '../credentials';
import { knowledgeClient, KnowledgeError, withCaller } from '../database';
import { trustedOrigin } from '../origin';
import { knowledgeFailure, knowledgeReply } from '../responses';

export const bodyLimit = 96 * 1024;

export async function agentRequest(
  request: Request,
  audience: 'api' | 'mcp',
  run: (context: KnowledgeContext, input: unknown) => Promise<Response>
) {
  try {
    const stage = applicationStage(process.env);
    if (!stage || !process.env.VAULT_AGENT_DATABASE_URL?.trim())
      throw new KnowledgeError('not_found');
    if (
      request.method !== 'POST' ||
      new URL(request.url).search ||
      request.headers.has('cookie') ||
      !trustedOrigin(request.headers, stage, 'agent')
    )
      return knowledgeReply({ error: 'forbidden' }, 403);
    const credential = parseCredential(
      request.headers.get('authorization'),
      stage,
      audience
    );
    // Finish reading before taking a credential lock. JSON-RPC batches are not supported.
    const input = await readBoundedJson(request, bodyLimit);
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw new KnowledgeError('invalid');
    const session = {
      stage,
      client: knowledgeClient(stage, 'agent'),
      credential,
    };
    return await withCaller(session, (ctx) => run(ctx, input));
  } catch (error) {
    const failure = knowledgeFailure(error);
    if (failure.status === 401)
      failure.headers.set('WWW-Authenticate', 'Bearer realm="coding-vault"');
    if (failure.status === 429) failure.headers.set('Retry-After', '60');
    return failure;
  }
}
