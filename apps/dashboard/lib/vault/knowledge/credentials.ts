import 'server-only';

import type { ApplicationStage } from '@bubbles/database-access/environment';

import { createHash, randomBytes, randomUUID } from 'node:crypto';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import type { KnowledgeSession } from './database';
import { KnowledgeError, withKnowledge } from './database';
import { oauthConfig } from './oauth/config';
import { destination } from './target';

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
  .max(16)
  .refine(
    (items) => new Set(items.map((item) => item.spaceId)).size === items.length
  );

export const credentialCommand = z.discriminatedUnion('action', [
  z
    .strictObject({
      action: z.literal('issue'),
      label: z
        .string()
        .trim()
        .min(1)
        .max(80)
        .regex(/^\P{Cc}+$/u),
      audience: z.enum(['api', 'mcp', 'mcp_oauth']),
      days: z.int().min(1).max(90).default(30),
      assignments: assignments.default([]),
      publicActions: z
        .array(z.enum(['read', 'suggest']))
        .max(2)
        .refine((items) => new Set(items).size === items.length)
        .default([]),
    })
    .refine(
      (input) => input.assignments.length + input.publicActions.length > 0
    ),
  z.strictObject({ action: z.literal('list'), userId: z.uuid().optional() }),
  z.strictObject({ action: z.literal('revoke'), credentialId: z.uuid() }),
  z.strictObject({
    action: z.literal('restrict'),
    credentialId: z.uuid(),
    target: destination,
    remove: z.enum(['read', 'suggest']),
  }),
  z.strictObject({
    action: z.literal('history'),
    credentialId: z.uuid(),
    offset: z.int().min(0).max(100_000).default(0),
  }),
  z.strictObject({
    action: z.literal('set_release'),
    credentialId: z.uuid(),
    spaceId: z.uuid(),
    enabled: z.boolean(),
  }),
]);

const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex');
type Audience = 'api' | 'mcp';
const prefix = (stage: ApplicationStage, audience: Audience) =>
  'cv1.' + (stage === 'production' ? 'prod' : 'dev') + '.' + audience + '.';

/** Only the scoped digest crosses the database boundary. */
export function parseCredential(
  header: string | null,
  stage: ApplicationStage,
  audience: Audience
) {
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
        sql`select c.*, ${schema}.knowledge_public_actions(c.id) as "publicActions"
          from ${schema}.knowledge_credentials_for(${input.userId ?? null}::uuid) c`
      );
      return { credentials: [...credentials] };
    }

    if (input.action === 'issue') {
      const credentialId = randomUUID();
      const token =
        input.audience === 'mcp_oauth'
          ? null
          : prefix(session.stage, input.audience) +
            credentialId +
            '.' +
            randomBytes(32).toString('hex');
      const proof = token
        ? digest(token)
        : oauthConfig(session.stage)?.proof(
            session.principal.userId.toLowerCase(),
            credentialId
          );
      if (!proof) throw new KnowledgeError('not_found');
      const inputs = sql`${credentialId}::uuid,${input.label},${input.audience},${proof},${input.days},${JSON.stringify(input.assignments)}::jsonb`;
      const issue = input.publicActions.length
        ? sql`${schema}.knowledge_issue_public(${inputs},array(select jsonb_array_elements_text(${JSON.stringify(input.publicActions)}::jsonb)))`
        : sql`${schema}.knowledge_issue(${inputs})`;
      const [row] = await tx.execute<{
        expiresAt: string | null;
      }>(sql`select ${issue} as "expiresAt"`);
      if (!row?.expiresAt) throw new KnowledgeError('not_found');
      return {
        credentialId,
        expiresAt: row.expiresAt,
        ...(token && { token }),
      };
    }
    if (input.action === 'history') {
      const [row] = await tx.execute<{
        events: unknown[] | null;
      }>(sql`select ${schema}.knowledge_credential_history(
        ${input.credentialId}::uuid,${input.offset}) as events`);
      if (!row?.events) throw new KnowledgeError('not_found');
      return { events: row.events };
    }
    let change;
    switch (input.action) {
      case 'revoke':
        change = sql`${schema}.knowledge_revoke(${input.credentialId}::uuid)`;
        break;
      case 'set_release':
        change = sql`${schema}.knowledge_set_release(${input.credentialId}::uuid,${input.spaceId}::uuid,${input.enabled})`;
        break;
      case 'restrict':
        change = sql`${schema}.knowledge_restrict(${input.credentialId}::uuid,
          ${input.target.kind === 'internal' ? input.target.spaceId : null}::uuid,${input.remove})`;
        break;
    }
    const [row] = await tx.execute<{ ok: boolean }>(
      sql`select ${change} as ok`
    );
    if (!row?.ok) throw new KnowledgeError('not_found');
    return { credentialId: input.credentialId, updated: true };
  });
}
