import 'server-only';

import type { ApplicationStage } from '@bubbles/database-access/environment';

import { createHash, randomBytes, randomUUID } from 'node:crypto';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import type { AgentSession, KnowledgeSession } from './database';
import { KnowledgeError, withKnowledge } from './database';

const assignments = z
  .array(
    z.strictObject({
      spaceId: z.uuid().toLowerCase(),
      actions: z
        .array(z.enum(['read', 'suggest']))
        .min(1)
        .max(2)
        .refine((items) => new Set(items).size === items.length),
    })
  )
  .min(1)
  .max(16)
  .refine(
    (items) => new Set(items.map((item) => item.spaceId)).size === items.length
  );

export const credentialCommand = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('issue'),
    label: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^\P{Cc}+$/u),
    audience: z.enum(['api', 'mcp']),
    days: z.int().min(1).max(90).default(30),
    assignments,
  }),
  z.strictObject({ action: z.literal('list'), userId: z.uuid().optional() }),
  z.strictObject({ action: z.literal('revoke'), credentialId: z.uuid() }),
  z.strictObject({
    action: z.literal('set_release'),
    credentialId: z.uuid(),
    spaceId: z.uuid(),
    enabled: z.boolean(),
  }),
]);

const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex');
type Audience = AgentSession['credential']['audience'];
const prefix = (stage: ApplicationStage, audience: Audience) =>
  'cv1.' + (stage === 'production' ? 'prod' : 'dev') + '.' + audience + '.';

/** Only the scoped digest crosses the database boundary. */
export function parseCredential(
  header: string | null,
  stage: ApplicationStage,
  audience: Audience
): AgentSession['credential'] {
  const token = header?.match(
    /^Bearer (cv1\.(?:dev|prod)\.(?:mcp|api)\.([a-f0-9-]{36})\.[a-f0-9]{64})$/
  );
  if (
    !token ||
    !token[1]?.startsWith(prefix(stage, audience)) ||
    !z.uuidv4().safeParse(token[2]).success ||
    !token[2]
  )
    throw new KnowledgeError('unauthorized');
  return { id: token[2], digest: digest(token[1]), audience };
}

export function runCredentialCommand(
  session: KnowledgeSession,
  input: z.infer<typeof credentialCommand>
) {
  return withKnowledge(session, 'contribute', async ({ tx, schema }) => {
    if (input.action === 'list') {
      const credentials = await tx.execute(
        sql`select * from ${schema}.knowledge_credentials_for(${input.userId ?? null}::uuid)`
      );
      return { credentials: [...credentials] };
    }

    if (input.action === 'issue') {
      const credentialId = randomUUID();
      const token =
        prefix(session.stage, input.audience) +
        credentialId +
        '.' +
        randomBytes(32).toString('hex');
      const [row] = await tx.execute<{
        expiresAt: string | null;
      }>(sql`select ${schema}.knowledge_issue(
        ${credentialId}::uuid,${input.label},${input.audience},${digest(token)},${input.days},${JSON.stringify(input.assignments)}::jsonb) as "expiresAt"`);
      if (!row?.expiresAt) throw new KnowledgeError('not_found');
      return { credentialId, expiresAt: row.expiresAt, token };
    }
    const change =
      input.action === 'revoke'
        ? sql`${schema}.knowledge_revoke(${input.credentialId}::uuid)`
        : sql`${schema}.knowledge_set_release(${input.credentialId}::uuid,${input.spaceId}::uuid,${input.enabled})`;
    const [row] = await tx.execute<{ ok: boolean }>(
      sql`select ${change} as ok`
    );
    if (!row?.ok) throw new KnowledgeError('not_found');
    return { credentialId: input.credentialId, updated: true };
  });
}
