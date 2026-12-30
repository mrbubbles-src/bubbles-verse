import 'server-only';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import type { KnowledgeContext } from '../database';
import type { SearchPage } from '../retrieval';
import { KnowledgeError } from '../database';
import {
  maxDocumentBytes,
  maxSectionBytes,
  outline,
  sectionText,
} from '../markdown';
import { articleFilters, pageOptions, pageResult, paging } from '../retrieval';
import { sectionId } from '../submissions';
import { publicTarget } from '../target';
import { articleType, publicId, publicVersion } from './fields';

export const publicSearch = z
  .strictObject({
    mode: z.enum(['articles', 'categories', 'targets']).default('articles'),
    target: publicTarget,
    ...paging,
    tags: articleFilters.tags,
    articleType: articleType.optional(),
    categoryId: publicId.optional(),
  })
  .refine((input) =>
    input.mode === 'targets' || input.mode === 'categories'
      ? !input.articleType && !input.tags
      : Boolean(
          input.query ||
          input.tags?.length ||
          input.categoryId ||
          input.articleType
        )
  );

export const publicArticle = z.strictObject({
  target: publicTarget,
  itemId: publicId,
  revisionId: publicVersion.optional(),
  outlineOnly: z.boolean().default(false),
});
export const publicSection = z.strictObject({
  target: publicTarget,
  itemId: publicId,
  revisionId: publicVersion,
  sectionId,
});

export async function searchPublic(
  { tx, schema }: KnowledgeContext,
  input: z.infer<typeof publicSearch>
) {
  const options = sql`${JSON.stringify(pageOptions(input))}::jsonb`;
  const search =
    input.mode === 'categories'
      ? sql`${schema}.knowledge_categories(null::uuid,${options})`
      : sql`${schema}.knowledge_public_search(${options})`;
  const [page] = await tx.execute<{
    result: SearchPage;
  }>(sql`select ${search} as result`);
  return pageResult(input, page?.result);
}

const published = z.strictObject({
  articleType,
  itemId: publicId,
  revisionId: publicVersion,
  title: z.string(),
  description: z.string(),
  slug: z.string(),
  tags: z.array(z.string()),
  categoryId: publicId,
  categoryName: z.string(),
  parentId: publicId.nullable(),
  parentName: z.string().nullable(),
  body: z.string(),
});

/** The importer wraps literal text segments in JSON string expressions. */
function unwrapLiterals(text: string) {
  if (/^(?:```|~~~|<MarkdownCode)/.test(text)) return text;
  return text.replace(/\{("(?:[^"\\]|\\.)*")\}/g, (token, value: string) => {
    try {
      const string: unknown = JSON.parse(value);
      return typeof string === 'string' ? string : token;
    } catch {
      return token;
    }
  });
}

/** Decode the serializer's exact code component without evaluating any MDX. */
function codeExample(block: string) {
  const [component, codeLine, languageLine, filename, end, ...extra] = block
    .split('\n')
    .map((line) => line.trim());
  if (
    component !== '<MarkdownCodeBlock' ||
    end !== '/>' ||
    extra.length ||
    !codeLine?.startsWith('code={') ||
    !codeLine.endsWith('}') ||
    !languageLine?.startsWith('language={') ||
    !languageLine.endsWith('}') ||
    (filename && !filename.startsWith('filename={'))
  )
    return block;
  try {
    const code: unknown = JSON.parse(codeLine.slice(6, -1));
    const language: unknown = JSON.parse(languageLine.slice(10, -1));
    if (
      typeof code !== 'string' ||
      typeof language !== 'string' ||
      !/^[a-z0-9_+.#-]{1,32}$/i.test(language)
    )
      return block;
    const longest =
      code.match(/`+/g)?.reduce((size, run) => Math.max(size, run.length), 2) ??
      2;
    const fence = '`'.repeat(longest + 1);
    return fence + language + '\n' + code + '\n' + fence;
  } catch {
    return block;
  }
}

/** Remove known serializer wrappers only. Never evaluate stored MDX or fetch referenced URLs. */
export function publicText(body: string) {
  if (!body.startsWith('<div data-block-id="')) return body;
  return body
    .split('\n\n</div>\n\n<div data-block-id="')
    .map((part, i) => {
      const wrapped = i ? '<div data-block-id="' + part : part;
      const block = wrapped
        .replace(
          /^<div data-block-id="[A-Za-z0-9_.:-]*"(?: data-markdown-import)?>\n\n/,
          ''
        )
        .replace(/\n\n<\/div>$/, '');
      if (block.startsWith('<MarkdownCodeBlock')) return codeExample(block);
      const text =
        block.startsWith('<p>') && block.endsWith('</p>')
          ? block.slice(3, -4)
          : block;
      return wrapped.split('\n', 1)[0]?.endsWith(' data-markdown-import>')
        ? unwrapLiterals(text)
        : text;
    })
    .join('\n\n');
}

// Legacy content can include media, components and oversized sections. Serve a
// bounded read-only text excerpt instead of importing or evaluating it.
function legacyView(text: string) {
  let bytes = 0;
  let excerpt = '';
  for (const char of text) {
    bytes += Buffer.byteLength(char);
    if (bytes > maxSectionBytes) break;
    excerpt += char;
  }
  return { excerpt, truncated: excerpt.length < text.length };
}

type Input = z.infer<typeof publicArticle> | z.infer<typeof publicSection>;
export async function readPublic(
  { tx, schema }: KnowledgeContext,
  input: Input
) {
  const [row] = await tx.execute<{ result: unknown }>(
    sql`select ${schema}.knowledge_public_article(${input.itemId}) as result`
  );
  if (!row?.result) throw new KnowledgeError('not_found');
  const { body, ...info } = published.parse(row.result);
  const { itemId, revisionId } = info;
  if (input.revisionId && input.revisionId !== revisionId)
    throw new KnowledgeError('conflict');
  const markdown = publicText(body);
  try {
    if (Buffer.byteLength(markdown) > maxDocumentBytes)
      throw new KnowledgeError('invalid');
    if ('sectionId' in input)
      return {
        itemId,
        revisionId,
        sectionId: input.sectionId,
        markdown: sectionText(markdown, input.sectionId),
      };
    return {
      ...info,
      sections: outline(markdown),
      ...(!input.outlineOnly && { markdown }),
    };
  } catch (error) {
    if (!(error instanceof KnowledgeError && error.reason === 'invalid'))
      throw error;
    if ('sectionId' in input) throw new KnowledgeError('not_found');
    return {
      ...info,
      sections: [],
      readOnly: true,
      ...(!input.outlineOnly && legacyView(markdown)),
    };
  }
}
