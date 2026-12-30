import 'server-only';

import { createHash } from 'node:crypto';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import type { KnowledgeCaller, KnowledgeContext } from './database';
import { KnowledgeError, withCaller } from './database';
import {
  articleFields,
  importDocument,
  maxSectionBytes,
  replaceSection,
} from './markdown';

export const internalTarget = z.strictObject({
  kind: z.literal('internal'),
  spaceId: z.uuid().toLowerCase(),
});
export const explanation = z
  .string()
  .trim()
  .min(1)
  .max(600)
  .regex(/^\P{Cc}+$/u);
export const sectionId = z.string().regex(/^s(?:[1-9]|[1-5]\d|6[0-4])$/);

const submissionFields = {
  target: internalTarget,
  requestId: z.uuid().toLowerCase(),
  reason: explanation,
  intent: z.enum(['review_only', 'internal_if_allowed']).default('review_only'),
};

export const draftFields = {
  ...articleFields,
  categoryId: z.uuid().toLowerCase().nullable(),
  sources: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(300)
        .regex(/^\P{Cc}+$/u)
    )
    .max(8)
    .default([]),
};

export const newArticle = z.strictObject({
  ...submissionFields,
  ...draftFields,
});
export const articleUpdate = z.strictObject({
  ...submissionFields,
  itemId: z.uuid().toLowerCase(),
  baseRevisionId: z.uuid().toLowerCase(),
  sectionId,
  markdown: z.string().min(1).max(maxSectionBytes),
});
export const submission = z.union([newArticle, articleUpdate]);
type Submission = z.infer<typeof submission>;

export const receiptSchema = z.strictObject({
  proposalId: z.uuid(),
  itemId: z.uuid(),
  revisionId: z.uuid(),
  status: z.enum(['pending_review', 'released_internal']),
});
export type Receipt = z.infer<typeof receiptSchema>;

type Outcome = {
  error?: 'not_found' | 'conflict' | 'invalid';
  receipt?: Receipt;
  source?: { serializedContent: string; editorContent: unknown };
};

export function checkedResult<
  T extends { error?: 'not_found' | 'conflict' | 'invalid' },
>(result: T | undefined): T {
  if (!result) throw new KnowledgeError('unavailable');
  if (result.error) throw new KnowledgeError(result.error);
  return result;
}

export function draftDocument({
  markdown,
  title,
  description,
  categoryId,
  sources,
  tags,
}: z.infer<z.ZodObject<typeof draftFields>>) {
  return {
    title,
    description,
    categoryId,
    sources,
    tags,
    ...importDocument(markdown),
  };
}

/** Hash validated commands before generating editor IDs. Replays never advance a release. */
export function submitKnowledge(
  session: KnowledgeCaller,
  input: Submission
): Promise<Receipt> {
  return withCaller(session, (context) => submitInContext(context, input));
}

export async function submitInContext(
  { tx, schema }: KnowledgeContext,
  input: Submission
) {
  const update = 'itemId' in input;
  const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');

  const params = sql`${input.target.spaceId}::uuid,${input.requestId}::uuid,${hash},
        ${update ? input.itemId : null}::uuid,${update ? input.baseRevisionId : null}::uuid`;
  const [prepared] = await tx.execute<{ result: Outcome }>(
    sql`select ${schema}.knowledge_prepare(${params}) as result`
  );
  const { source, receipt } = checkedResult(prepared?.result);
  if (receipt) return receiptSchema.parse(receipt);
  let doc;
  if (update) {
    if (!source) throw new KnowledgeError('unavailable');
    doc = replaceSection(source, input.sectionId, input.markdown);
  } else {
    doc = draftDocument(input);
  }
  const [saved] = await tx.execute<{
    result: Outcome;
  }>(sql`select ${schema}.knowledge_submit(${params},
        ${input.intent},${input.reason},${JSON.stringify(doc)}::jsonb) as result`);
  return receiptSchema.parse(checkedResult(saved?.result).receipt);
}
