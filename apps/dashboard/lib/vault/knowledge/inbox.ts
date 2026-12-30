import 'server-only';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import type { KnowledgeSession } from './database';
import { proposalStates } from '@/drizzle/db/knowledge/inbox';
import { withKnowledge } from './database';
import { publicId, publicVersion } from './publications/fields';
import {
  checkedResult,
  draftDocument,
  draftFields,
  explanation,
} from './submissions';

const spaceId = z.uuid();
const page = {
  spaceId,
  offset: z.int().min(0).max(100_000).default(0),
  limit: z.int().min(1).max(50).default(20),
};
const proposal = { spaceId, proposalId: z.uuid() };
const decision = { ...proposal, candidateRevisionId: z.uuid() };
const recovery = { spaceId, itemId: z.uuid(), reason: explanation };
const reference = { spaceId, itemId: z.uuid() };

export const inboxCommand = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list_references'), ...reference }),
  z.strictObject({
    action: z.literal('preview_reference'),
    ...reference,
    slug: z
      .string()
      .trim()
      .min(1)
      .max(240)
      .regex(/^\P{Cc}+$/u),
  }),
  z.strictObject({
    action: z.literal('link_public'),
    ...reference,
    currentRevisionId: z.uuid(),
    publicItemId: publicId,
    publicRevisionId: publicVersion,
  }),
  z.strictObject({
    action: z.literal('unlink_public'),
    ...reference,
    referenceId: z.uuid(),
  }),
  z.strictObject({
    action: z.literal('mine'),
    ...page,
    status: z.enum(proposalStates).optional(),
  }),
  z.strictObject({
    action: z.literal('inbox'),
    ...page,
    status: z.enum(proposalStates).default('pending_review'),
  }),
  z.strictObject({ action: z.literal('proposal'), ...proposal }),
  z.strictObject({
    action: z.literal('history'),
    ...page,
    itemId: z.uuid().optional(),
    credentialId: z.uuid().optional(),
    directOnly: z.boolean().default(false),
    since: z.iso.datetime().optional(),
    until: z.iso.datetime().optional(),
  }),
  z.strictObject({ action: z.literal('compare'), spaceId, eventId: z.uuid() }),
  z.strictObject({
    action: z.literal('revise'),
    ...decision,
    ...draftFields,
    note: explanation,
  }),
  z.strictObject({
    action: z.literal('accept'),
    ...decision,
    note: explanation.optional(),
  }),
  z.strictObject({
    action: z.literal('request_changes'),
    ...decision,
    note: explanation,
  }),
  z.strictObject({
    action: z.literal('reject'),
    ...decision,
    note: explanation,
  }),
  z.strictObject({
    action: z.literal('withdraw'),
    ...recovery,
    currentRevisionId: z.uuid(),
  }),
  z.strictObject({
    action: z.literal('restore'),
    ...recovery,
    currentRevisionId: z.uuid().nullable(),
    restoreRevisionId: z.uuid(),
  }),
]);

type Command = z.infer<typeof inboxCommand>;

function statement(schema: ReturnType<typeof sql.identifier>, input: Command) {
  if (
    input.action === 'list_references' ||
    input.action === 'preview_reference' ||
    input.action === 'link_public' ||
    input.action === 'unlink_public'
  ) {
    return sql`${schema}.knowledge_reference_action(${input.spaceId}::uuid,${input.itemId}::uuid,${JSON.stringify(input)}::jsonb)`;
  }
  if ('candidateRevisionId' in input) {
    const doc =
      input.action === 'revise' ? JSON.stringify(draftDocument(input)) : null;
    return sql`${schema}.knowledge_decide(${input.spaceId}::uuid,${input.proposalId}::uuid,
      ${input.candidateRevisionId}::uuid,${input.action},${input.note ?? null},${doc}::jsonb)`;
  }
  if ('currentRevisionId' in input) {
    return sql`${schema}.knowledge_recover(${input.spaceId}::uuid,${input.itemId}::uuid,${input.currentRevisionId}::uuid,
      ${input.action === 'restore' ? input.restoreRevisionId : null}::uuid,${input.reason})`;
  }
  return sql`${schema}.knowledge_review_page(${input.spaceId}::uuid,${JSON.stringify(input)}::jsonb)`;
}

export function runInboxCommand(session: KnowledgeSession, input: Command) {
  return withKnowledge(session, 'contribute', async ({ tx, schema }) => {
    const [row] = await tx.execute<{
      result: { error?: 'not_found' | 'conflict' | 'invalid' };
    }>(sql`select ${statement(schema, input)} as result`);
    return checkedResult(row?.result);
  });
}
