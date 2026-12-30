import 'server-only';

import { serializeToMdx } from '@bubbles/markdown-editor/serialize-to-mdx';
import { sql } from 'drizzle-orm';
import { z } from 'zod';

import type { KnowledgeContext, KnowledgeSession } from '../database';
import { vaultEntryEditorContentSchema } from '../../editor-content';
import { validateVaultEntryPath, VaultEntryPathError } from '../../entry-path';
import { KnowledgeError, withKnowledge } from '../database';
import { checkedResult, explanation } from '../submissions';
import { publicId, publicVersion } from './fields';
import { publicDocument, publicDraft } from './submissions';

const proposalId = z.uuid();
const decision = { proposalId, candidateRevisionId: z.uuid() };

export const publicationCommand = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('list'),
    status: z
      .enum(['pending_review', 'published', 'rejected'])
      .default('pending_review'),
    limit: z.int().min(1).max(50).default(20),
    offset: z.int().min(0).max(100_000).default(0),
  }),
  z.strictObject({ action: z.literal('preview'), proposalId }),
  z.strictObject({
    action: z.literal('history'),
    proposalId,
    revisionId: z.uuid().optional(),
    limit: z.int().min(1).max(50).default(20),
  }),
  z.strictObject({
    action: z.literal('compare'),
    proposalId,
    revisionId: z.uuid(),
  }),
  z.strictObject({
    action: z.literal('reject'),
    ...decision,
    note: explanation,
  }),
  z.strictObject({
    action: z.literal('revise'),
    ...decision,
    ...publicDraft,
    categoryId: publicId,
    slug: z
      .string()
      .trim()
      .min(1)
      .max(240)
      .regex(/^\P{Cc}+$/u),
  }),
  z.strictObject({
    action: z.literal('publish'),
    ...decision,
    reviewTag: publicVersion,
    confirmPublication: z.literal(true),
  }),
]);

type Command = z.infer<typeof publicationCommand>;
type Result = {
  error?: 'not_found' | 'invalid' | 'conflict';
  reviewTag?: string | null;
};

const reviewed = z.object({
  reviewTag: publicVersion,
  candidateRevisionId: z.uuid(),
  candidate: z.object({
    slug: z.string(),
    categoryId: publicId,
    editorContent: vaultEntryEditorContentSchema,
    serializedContent: z.string(),
  }),
  category: z.object({
    slug: z.string(),
    parentId: z.string().nullable(),
    parentSlug: z.string().nullable(),
    grandparentId: z.string().nullable(),
  }),
  current: z.object({ slug: z.string(), categoryId: publicId }).nullable(),
});

function verifyEdition(result: Result) {
  const preview = reviewed.parse(result);
  const { candidate, category, current } = preview;
  if (
    serializeToMdx({ blocks: candidate.editorContent.blocks }) !==
    candidate.serializedContent
  )
    throw new KnowledgeError('conflict');
  try {
    validateVaultEntryPath(
      { slug: candidate.slug, primaryCategoryId: candidate.categoryId },
      category,
      current
        ? { slug: current.slug, primaryCategoryId: current.categoryId }
        : undefined
    );
  } catch (error) {
    if (error instanceof VaultEntryPathError)
      throw new KnowledgeError('invalid');
    throw error;
  }
  return preview;
}

async function inbox(
  { tx, schema }: KnowledgeContext,
  command: Exclude<Command, { action: 'publish' }>
) {
  const args =
    command.action === 'revise'
      ? {
          action: command.action,
          proposalId: command.proposalId,
          candidateRevisionId: command.candidateRevisionId,
          document: publicDocument(command, command.slug),
        }
      : command;
  const options = sql`${JSON.stringify(args)}::jsonb`;
  const run =
    command.action === 'history' || command.action === 'compare'
      ? sql`${schema}.knowledge_public_history(${command.proposalId}::uuid,${options})`
      : sql`${schema}.knowledge_public_inbox(${options})`;
  const [row] = await tx.execute<{ result: Result }>(
    sql`select ${run} as result`
  );
  return checkedResult(row?.result);
}

export function reviewPublication(session: KnowledgeSession, input: Command) {
  return withKnowledge(session, 'contribute', async (context) => {
    if (input.action !== 'publish') return inbox(context, input);
    const result = await inbox(context, {
      action: 'preview',
      proposalId: input.proposalId,
    });
    if (!result.reviewTag || result.reviewTag !== input.reviewTag)
      throw new KnowledgeError('conflict');
    const preview = verifyEdition(result);
    if (preview.candidateRevisionId !== input.candidateRevisionId)
      throw new KnowledgeError('conflict');

    // Publish only the stored version. Under lock the database checks the
    // reviewer, current edition, category and attribution a final time.
    const { tx, schema } = context;
    const [row] = await tx.execute<{
      result: Result;
    }>(sql`select ${schema}.knowledge_public_publish(
      ${input.proposalId}::uuid,${input.candidateRevisionId}::uuid,${input.reviewTag}) as result`);
    return checkedResult(row?.result);
  });
}
