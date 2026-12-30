import 'server-only';

import { createHash } from 'node:crypto';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import type { KnowledgeCaller, KnowledgeContext } from './database';
import type { SearchSelection } from './search-results';
import { KnowledgeError, withCaller } from './database';
import { outline, sectionText } from './markdown';
import { articleType, publicId, publicVersion } from './publications/fields';
import { searchRows } from './search-results';
import { checkedResult, sectionId } from './submissions';
import { internalTarget } from './target';

export const paging = {
  query: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .regex(/^\P{Cc}+$/u)
    .optional(),
  limit: z.int().min(1).max(20).default(5),
  cursor: z
    .string()
    .regex(/^[1-9]\d{0,6}\.[a-f0-9]{64}$/)
    .optional(),
};

export const articleFilters = {
  tags: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(48)
        .regex(/^\P{Cc}+$/u)
    )
    .max(8)
    .optional(),
  categoryId: z.uuid().toLowerCase().optional(),
};

export const searchInput = z
  .strictObject({
    mode: z
      .enum(['articles', 'spaces', 'categories', 'targets'])
      .default('articles'),
    target: internalTarget.optional(),
    ...paging,
    ...articleFilters,
  })
  .refine(({ mode, target, query, tags, categoryId }) => {
    if (mode === 'spaces') return !target && !categoryId && !tags;
    if (!target) return false;
    return mode === 'targets' || mode === 'categories'
      ? !tags
      : Boolean(query || categoryId || tags?.length);
  }, 'Select an explicit target and at least one article filter, or discover spaces first.');

const article = {
  target: internalTarget,
  itemId: z.uuid().toLowerCase(),
};
export const articleInput = z.strictObject({
  ...article,
  revisionId: z.uuid().toLowerCase().optional(),
  outlineOnly: z.boolean().default(false),
  includeReferences: z.boolean().optional(),
});
export const sectionInput = z.strictObject({
  ...article,
  revisionId: z.uuid().toLowerCase(),
  sectionId,
});

type Search = z.infer<typeof searchInput>;
type Article = z.infer<typeof articleInput> | z.infer<typeof sectionInput>;
export type SearchPage = {
  error?: 'invalid' | 'not_found';
  scope: unknown;
  rows: unknown;
};

export function pageOptions<T extends z.infer<z.ZodObject<typeof paging>>>(
  input: T
) {
  const { cursor, ...options } = input;
  const offset = cursor ? Number(cursor.split('.')[0]) : 0;
  return { ...options, offset };
}

/** Cursors bind pagination to the query and live permissions. Never expose the scope or use a cursor for authorization. */
export function pageResult<
  T extends z.infer<z.ZodObject<typeof paging>> & SearchSelection,
>(input: T, page: SearchPage | undefined) {
  const { scope, rows: candidates } = checkedResult(page);
  const rows = searchRows(input, scope, candidates);
  const { offset, ...filters } = pageOptions(input);
  const cursor = (position: number) =>
    position +
    '.' +
    createHash('sha256')
      .update(JSON.stringify([scope, filters, position]))
      .digest('hex');
  if (input.cursor && input.cursor !== cursor(offset))
    throw new KnowledgeError('conflict');
  return {
    results: rows.slice(0, input.limit),
    nextCursor: rows.length > input.limit ? cursor(offset + input.limit) : null,
  };
}

export function searchKnowledge(session: KnowledgeCaller, input: Search) {
  return withCaller(session, (context) => searchInContext(context, input));
}

export async function searchInContext(
  { tx, schema }: KnowledgeContext,
  input: Search
) {
  const search =
    input.mode === 'categories'
      ? sql`${schema}.knowledge_categories`
      : sql`${schema}.knowledge_search`;
  const [page] = await tx.execute<{
    result: SearchPage;
  }>(sql`select ${search}(
      ${input.target?.spaceId ?? null}::uuid,${JSON.stringify(pageOptions(input))}::jsonb) as result`);
  return pageResult(input, page?.result);
}

const document = z.strictObject({
  itemId: z.uuid(),
  revisionId: z.uuid(),
  title: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
  categoryId: z.uuid().nullable(),
  markdown: z.string(),
});

const publicReferences = z
  .array(
    z.strictObject({
      itemId: publicId,
      revisionId: publicVersion,
      title: z.string(),
      slug: z.string(),
      articleType,
    })
  )
  .max(8);

export function readKnowledge(session: KnowledgeCaller, input: Article) {
  return withCaller(session, (context) => readInContext(context, input));
}

export async function readInContext(
  { tx, schema }: KnowledgeContext,
  input: Article
) {
  const include = 'includeReferences' in input && input.includeReferences;
  const pair = sql`${input.target.spaceId}::uuid,${input.itemId}::uuid`;
  // Read the release and its optional references in the same statement snapshot.
  const links = include
    ? sql`${schema}.knowledge_linked_articles(${pair})`
    : sql`null`;
  const [row] = await tx.execute<{
    result: unknown;
    links: unknown;
  }>(
    sql`select ${schema}.knowledge_article(${pair}) as result,${links} as links`
  );
  if (!row?.result) throw new KnowledgeError('not_found');
  const { markdown, ...info } = document.parse(row.result);
  if (input.revisionId && input.revisionId !== info.revisionId)
    throw new KnowledgeError('conflict');
  if ('sectionId' in input)
    return {
      itemId: info.itemId,
      revisionId: info.revisionId,
      sectionId: input.sectionId,
      markdown: sectionText(markdown, input.sectionId),
    };
  return {
    ...info,
    sections: outline(markdown),
    ...(include && { references: publicReferences.parse(row.links) }),
    ...(!input.outlineOnly && { markdown }),
  };
}
