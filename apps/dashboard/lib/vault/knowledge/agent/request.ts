import 'server-only';

import { readBoundedJson } from '@/lib/http/bounded-json';

import { applicationStage } from '@bubbles/database-access/environment';

import type { KnowledgeContext } from '../database';
import type { OAuthConfig } from '../oauth/config';
import type { Consent } from '../oauth/resource';
import { loginUrl } from '../access/login';
import { parseCredential } from '../credentials';
import { knowledgeClient, KnowledgeError, withCaller } from '../database';
import { oauthConfig } from '../oauth/config';
import { authenticationChallenge } from '../oauth/resource';
import { oauthCredential } from '../oauth/token';
import { trustedOrigin } from '../origin';
import { knowledgeFailure, knowledgeReply } from '../responses';

export const bodyLimit = 96 * 1024;

export async function agentRequest(
  request: Request,
  audience: 'api' | 'mcp',
  run: (
    context: KnowledgeContext,
    input: unknown,
    consent: Consent | null
  ) => Promise<Response>
) {
  let oauth: OAuthConfig | null = null;
  try {
    const stage = applicationStage(process.env);
    if (!stage || !loginUrl('agent')) throw new KnowledgeError('not_found');
    if (
      request.method !== 'POST' ||
      new URL(request.url).search ||
      request.headers.has('cookie') ||
      !trustedOrigin(request.headers, stage, 'agent')
    )
      return knowledgeReply({ error: 'forbidden' }, 403);
    if (audience === 'mcp') oauth = oauthConfig(stage);
    const header = request.headers.get('authorization');
    const credential =
      oauth && header && !header.startsWith('Bearer cv1.')
        ? await oauthCredential(header, oauth)
        : parseCredential(header, stage, audience);
    const consent =
      oauth && credential.audience === 'mcp_oauth'
        ? { scopes: credential.scopes, metadataUrl: oauth.metadataUrl }
        : null;
    // Finish reading before taking a credential lock. JSON-RPC batches are not supported.
    const input = await readBoundedJson(request, bodyLimit);
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw new KnowledgeError('invalid');
    const session = {
      stage,
      client: knowledgeClient(stage, 'agent'),
      credential,
    };
    return await withCaller(session, (ctx) => run(ctx, input, consent));
  } catch (error) {
    const failure = knowledgeFailure(error);
    if (failure.status === 401)
      failure.headers.set(
        'WWW-Authenticate',
        oauth
          ? authenticationChallenge(oauth, request.headers.has('authorization'))
          : 'Bearer realm="coding-vault"'
      );
    if (failure.status === 429) failure.headers.set('Retry-After', '60');
    return failure;
  }
}
