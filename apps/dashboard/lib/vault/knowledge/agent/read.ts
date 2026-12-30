import 'server-only';

import { z } from 'zod';

import type { KnowledgeContext } from '../database';
import { KnowledgeError } from '../database';
import {
  articleType,
  publicArticle,
  publicId,
  publicSearch,
  publicSection,
  publicTarget,
  readPublic,
  searchPublic,
} from '../publications/reader';
import {
  articleInput,
  readInContext,
  searchInContext,
  searchInput,
  sectionInput,
} from '../retrieval';
import { internalTarget } from '../submissions';

export const destination = z.discriminatedUnion('kind', [
  publicTarget,
  internalTarget,
]);

// MCP requires an object at the schema root. Validate the selected branch again
// so public-only fields cannot be smuggled into an internal operation or vice versa.
export function validate<S extends z.ZodType>(
  contract: S,
  value: unknown
): z.output<S> {
  const parsed = contract.safeParse(value);
  if (!parsed.success) throw new KnowledgeError('invalid');
  return parsed.data;
}

export const searchSchema = z.strictObject({
  ...searchInput.shape,
  target: destination.optional(),
  categoryId: publicId.optional(),
  articleType: articleType.optional(),
});
export const articleSchema = z.strictObject({
  ...publicArticle.shape,
  target: destination,
  revisionId: publicId.optional(),
});
export const sectionSchema = z.strictObject({
  ...publicSection.shape,
  target: destination,
  revisionId: publicId,
});

export function search(
  ctx: KnowledgeContext,
  input: z.infer<typeof searchSchema>
) {
  return input.target?.kind === 'public'
    ? searchPublic(ctx, validate(publicSearch, input))
    : searchInContext(ctx, validate(searchInput, input));
}
export function read(
  ctx: KnowledgeContext,
  input: z.infer<typeof articleSchema>
) {
  return input.target.kind === 'public'
    ? readPublic(ctx, validate(publicArticle, input))
    : readInContext(ctx, validate(articleInput, input));
}
export function section(
  ctx: KnowledgeContext,
  input: z.infer<typeof sectionSchema>
) {
  return input.target.kind === 'public'
    ? readPublic(ctx, validate(publicSection, input))
    : readInContext(ctx, validate(sectionInput, input));
}
