import { projectId } from '@bubbles/website-content/projects';
import { z } from 'zod';

const current = z.strictObject({ id: projectId, revision: z.int().positive() });
const entries = z.array(current).max(9999);
const rank = z.int().min(1).max(9999);
const slot = z.int().min(1).max(4).nullable();

// List membership determines placement. No text, media or publication state is accepted.
export const websiteOrder = z.discriminatedUnion('section', [
  z.strictObject({
    section: z.literal('projects'),
    pinned: entries.max(4),
    entries,
  }),
  z.strictObject({
    section: z.enum(['mascots', 'career']),
    entries: entries.min(1),
  }),
]);

export type WebsiteOrder = z.infer<typeof websiteOrder>;

export const publishedPlacement = {
  publishedOrder: rank.nullish(),
  publishedLabel: z.strictObject({ de: z.string(), en: z.string() }).nullish(),
};

export const orderChange = current.extend({
  publishedRevision: z.int().positive(),
  publishedOrder: rank,
  publishedPin: slot,
  draftOrder: rank,
  draftPin: slot,
});
export const orderResult = z.strictObject({
  changes: z.array(orderChange),
  refreshPending: z.boolean(),
});
export type OrderChange = z.infer<typeof orderChange>;
