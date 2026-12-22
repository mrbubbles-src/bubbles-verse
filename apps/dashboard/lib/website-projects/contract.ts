import { projectDraft, projectId } from '@bubbles/website-content/projects';
import { z } from 'zod';

const current = { id: projectId, revision: z.int().min(1) };

export const editProject = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('create'), draft: projectDraft }),
  z.strictObject({
    action: z.literal('save'),
    ...current,
    draft: projectDraft,
  }),
  z.strictObject({ action: z.literal('publish'), ...current }),
  z.strictObject({ action: z.literal('withdraw'), ...current }),
]);
export type ProjectEdit = z.infer<typeof editProject>;
export const projectRecord = z.strictObject({
  ...current,
  draft: projectDraft,
  publishedRevision: z.int().nullable(),
  publishedPin: z.int().nullable(),
});
export type ProjectRecord = z.infer<typeof projectRecord>;
export type MutationResult =
  { record: ProjectRecord; refreshPending?: boolean } | { error: string };
