import { z } from 'zod';

export const internalTarget = z.strictObject({
  kind: z.literal('internal'),
  spaceId: z.uuid().toLowerCase(),
});
export const publicTarget = z.strictObject({ kind: z.literal('public') });
export const destination = z.discriminatedUnion('kind', [
  publicTarget,
  internalTarget,
]);
