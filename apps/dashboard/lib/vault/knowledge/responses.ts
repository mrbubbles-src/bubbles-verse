import 'server-only';

import { KnowledgeError } from './database';

export function knowledgeReply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer',
      Vary: 'Origin, Cookie, Authorization',
    },
  });
}

const status = {
  invalid: 400,
  unauthorized: 401,
  rate_limited: 429,
  not_found: 404,
  conflict: 409,
  unavailable: 503,
} as const;

/** Never forward a query, parameter, internal identifier or validation trace. */
export function knowledgeFailure(error: unknown) {
  if (
    error instanceof KnowledgeError &&
    typeof error.reason === 'string' &&
    Object.hasOwn(status, error.reason)
  )
    return knowledgeReply({ error: error.reason }, status[error.reason]);
  const cause = error instanceof Error && error.cause ? error.cause : error;
  const code =
    cause && typeof cause === 'object' && 'code' in cause ? cause.code : null;
  if (code === '42501') return knowledgeReply({ error: 'not_found' }, 404);
  if (code === '23505' || code === '40001' || code === '40P01')
    return knowledgeReply({ error: 'conflict' }, 409);
  if (code === '23503' || code === '23514')
    return knowledgeReply({ error: 'invalid' }, 400);
  return knowledgeReply({ error: 'unavailable' }, 503);
}
