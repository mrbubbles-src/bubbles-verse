import 'server-only';

import { z } from 'zod';

import type { KnowledgeContext } from '../database';
import { articleType, publicId } from '../publications/fields';
import {
  proposePublic,
  publicNew,
  publicUpdate,
} from '../publications/submissions';
import {
  articleUpdate,
  draftFields,
  newArticle,
  submitInContext,
} from '../submissions';
import { destination } from '../target';
import { validate } from './read';

export const createSchema = z.strictObject({
  ...newArticle.shape,
  target: destination,
  categoryId: publicId.nullable(),
  articleType: articleType.optional(),
  sources: draftFields.sources.removeDefault().optional(),
});
export const updateSchema = z.strictObject({
  ...articleUpdate.shape,
  target: destination,
  itemId: publicId,
  baseRevisionId: publicId,
});

export function create(
  ctx: KnowledgeContext,
  input: z.infer<typeof createSchema>
) {
  return input.target.kind === 'public'
    ? proposePublic(ctx, validate(publicNew, input))
    : submitInContext(ctx, validate(newArticle, input));
}
export function update(
  ctx: KnowledgeContext,
  input: z.infer<typeof updateSchema>
) {
  return input.target.kind === 'public'
    ? proposePublic(ctx, validate(publicUpdate, input))
    : submitInContext(ctx, validate(articleUpdate, input));
}
