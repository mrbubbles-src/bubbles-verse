import 'server-only';

import { z } from 'zod';

import type { destination } from './target';
import { KnowledgeError } from './database';
import { articleType, publicId, publicVersion } from './publications/fields';

const space = z.strictObject({
  spaceId: z.uuid(),
  name: z.string(),
  canRead: z.boolean(),
  canSuggest: z.boolean(),
  canRelease: z.boolean(),
});

function category(id: z.ZodType<string>) {
  return z.strictObject({
    categoryId: id,
    name: z.string(),
    parentId: id.nullable(),
    parentName: z.string().nullable(),
  });
}

const summary = {
  title: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
  parentName: z.string().nullable(),
  relevance: z.number().positive(),
};
const internalHit = z.strictObject({
  ...summary,
  itemId: z.uuid(),
  revisionId: z.uuid(),
  categoryId: z.uuid().nullable(),
  categoryName: z.string().nullable(),
});
const publicHit = z.strictObject({
  ...summary,
  itemId: publicId,
  revisionId: publicVersion,
  articleType,
  slug: z.string(),
  categoryId: publicId,
  categoryName: z.string(),
});
const internalCategory = category(z.uuid());
const publicCategory = category(publicId);

const rights = z.array(z.string());
const internalScope = z.object({ target_id: z.uuid(), rights });
const publicScope = z.object({ user_id: z.uuid(), key_id: z.uuid(), rights });

export type SearchSelection = {
  mode: 'spaces' | 'articles' | 'categories' | 'targets';
  target?: z.infer<typeof destination>;
  limit: number;
};

function checked<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new KnowledgeError('unavailable');
  return result.data;
}

/** SQL enforces visibility. Reject a mismatched projection before any transport can serialize it. */
export function searchRows(
  { mode, target, limit }: SearchSelection,
  scope: unknown,
  rows: unknown
) {
  // The extra row is the lookahead for nextCursor.
  if (mode === 'spaces') {
    const allowed = checked(internalScope.array(), scope ?? []);
    const ids = new Set(allowed.map((entry) => entry.target_id));
    const spaces = checked(space.array().max(limit + 1), rows);
    if (spaces.some((entry) => !ids.has(entry.spaceId)))
      throw new KnowledgeError('unavailable');
    return spaces;
  }
  const action = mode === 'targets' ? 'suggest' : 'read';
  if (target?.kind === 'public') {
    const access = checked(publicScope, scope);
    if (!access.rights.includes(action))
      throw new KnowledgeError('unavailable');
    const schema = mode === 'articles' ? publicHit : publicCategory;
    return checked(schema.array().max(limit + 1), rows);
  }
  const access = checked(internalScope, scope);
  if (target?.spaceId !== access.target_id || !access.rights.includes(action))
    throw new KnowledgeError('unavailable');
  const schema = mode === 'articles' ? internalHit : internalCategory;
  return checked(schema.array().max(limit + 1), rows);
}
