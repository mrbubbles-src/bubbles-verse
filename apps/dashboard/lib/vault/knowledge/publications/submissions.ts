import 'server-only';

import { createHash } from 'node:crypto';

import { serializeToMdx } from '@bubbles/markdown-editor/serialize-to-mdx';
import { sql } from 'drizzle-orm';
import { z } from 'zod';

import type { KnowledgeContext } from '../database';
import { vaultEntryEditorContentSchema } from '../../editor-content';
import { KnowledgeError } from '../database';
import {
  articleFields,
  importDocument,
  maxSectionBytes,
  replaceSection,
} from '../markdown';
import { checkedResult, explanation, sectionId } from '../submissions';
import { publicTarget } from '../target';
import { articleType, publicId, publicVersion } from './fields';
import { publicText } from './reader';

const fields = {
  target: publicTarget,
  requestId: z.uuid().toLowerCase(),
  reason: explanation,
  intent: z.enum(['review_only', 'internal_if_allowed']).default('review_only'),
};

export const publicDraft = {
  ...articleFields,
  articleType,
  title: articleFields.title.max(160),
  description: articleFields.description.max(240),
  categoryId: publicId.nullable(),
};

export const publicNew = z.strictObject({ ...fields, ...publicDraft });
export const publicUpdate = z.strictObject({
  ...fields,
  itemId: publicId,
  baseRevisionId: publicVersion,
  sectionId,
  markdown: z.string().min(1).max(maxSectionBytes),
});

const receipt = z.strictObject({
  status: z.literal('pending_review'),
  proposalId: z.uuid(),
  revisionId: z.uuid(),
});
const source = z.object({
  body: z.string(),
  serializedContent: z.string(),
  editorContent: vaultEntryEditorContentSchema,
});
type Prepare = {
  error?: 'not_found' | 'conflict' | 'invalid';
  receipt?: unknown;
  source?: unknown;
};

function content(doc: ReturnType<typeof importDocument>) {
  return {
    markdown: doc.serializedContent,
    editorContent: doc.editorContent,
    serializedContent: serializeToMdx({ blocks: doc.editorContent.blocks }),
  };
}

export function publicDocument(
  input: z.infer<z.ZodObject<typeof publicDraft>>,
  slug: string | null
) {
  return {
    title: input.title,
    description: input.description,
    articleType: input.articleType,
    tags: [...new Set(input.tags)],
    categoryId: input.categoryId,
    slug,
    ...content(importDocument(input.markdown)),
  };
}

function changeSection(value: unknown, input: z.infer<typeof publicUpdate>) {
  const current = source.safeParse(value);
  if (!current.success) throw new KnowledgeError('invalid');
  const { body, editorContent, serializedContent } = current.data;
  // Do not turn hidden or diverging editor state into website content.
  if (serializeToMdx({ blocks: editorContent.blocks }) !== serializedContent)
    throw new KnowledgeError('conflict');
  return content(
    replaceSection(
      { serializedContent: publicText(body), editorContent },
      input.sectionId,
      input.markdown
    )
  );
}

export async function proposePublic(
  { tx, schema }: KnowledgeContext,
  input: z.infer<typeof publicNew> | z.infer<typeof publicUpdate>
) {
  const update = 'itemId' in input;
  const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const params = sql`${input.requestId}::uuid,${hash},${update ? input.itemId : null},${update ? input.baseRevisionId : null}`;
  const [first] = await tx.execute<{ result: Prepare }>(
    sql`select ${schema}.knowledge_public_prepare(${params}) as result`
  );
  const ready = checkedResult(first?.result);
  if (ready.receipt) return receipt.parse(ready.receipt);
  const doc = update
    ? changeSection(ready.source, input)
    : publicDocument(input, null);
  const [row] = await tx.execute<{
    result: Prepare;
  }>(sql`select ${schema}.knowledge_public_submit(
    ${params},${input.reason},${JSON.stringify(doc)}::jsonb) as result`);
  return receipt.parse(checkedResult(row?.result).receipt);
}
