import { z } from 'zod';

import { spaceActions } from '@/drizzle/db/knowledge/spaces';

const name = z
  .string()
  .trim()
  .normalize()
  .min(1)
  .max(120)
  .regex(/^[^\p{Cc}]+$/u);
const spaceId = z.uuid();
const category = {
  spaceId,
  name,
  parentId: z.uuid().nullable(),
  sortOrder: z.int().min(0).max(2_147_483_647),
};
const actions = z
  .array(z.enum(spaceActions))
  .max(spaceActions.length)
  .refine((values) => new Set(values).size === values.length);

export const spaceCommand = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list') }),
  z.strictObject({ action: z.literal('categories'), spaceId }),
  z.strictObject({ action: z.literal('manage'), spaceId: spaceId.optional() }),
  z.strictObject({ action: z.literal('create_space'), name }),
  z.strictObject({ action: z.literal('rename_space'), spaceId, name }),
  z.strictObject({
    action: z.literal('set_archived'),
    spaceId,
    archived: z.boolean(),
  }),
  z.strictObject({ action: z.literal('create_category'), ...category }),
  z.strictObject({
    action: z.literal('edit_category'),
    ...category,
    categoryId: z.uuid(),
  }),
  z.strictObject({
    action: z.literal('add_member'),
    spaceId,
    userId: z.uuid(),
    actions,
  }),
  z.strictObject({
    action: z.literal('set_grants'),
    spaceId,
    membershipId: z.uuid(),
    expected: actions,
    actions,
  }),
  z.strictObject({
    action: z.literal('revoke_member'),
    spaceId,
    membershipId: z.uuid(),
  }),
]);
export type SpaceCommand = z.output<typeof spaceCommand>;
