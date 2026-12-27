import { publishedPlacement } from '@/lib/website-order/contract';

import { projectId } from '@bubbles/website-content/projects';
import {
  belongsTo,
  section,
  sectionDraft,
} from '@bubbles/website-content/sections';
import { z } from 'zod';

const current = { id: projectId, revision: z.int().min(1) };

export const editSection = z
  .discriminatedUnion('action', [
    z.strictObject({
      section,
      action: z.literal('create'),
      draft: sectionDraft,
    }),
    z.strictObject({
      section,
      action: z.literal('save'),
      ...current,
      draft: sectionDraft,
    }),
    z.strictObject({ section, action: z.literal('publish'), ...current }),
    z.strictObject({ section, action: z.literal('withdraw'), ...current }),
  ])
  .refine(
    (action) => !('draft' in action) || belongsTo(action.section, action.draft)
  );

export type SectionEdit = z.infer<typeof editSection>;
export const sectionRecord = z.strictObject({
  ...current,
  draft: sectionDraft,
  ...publishedPlacement,
  publishedRevision: z.int().positive().nullable(),
});
export type SectionRecord = z.infer<typeof sectionRecord>;
