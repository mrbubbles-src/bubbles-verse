import type { VaultTables } from '@/drizzle/db/editorial';
import type { JsonValue } from '@/drizzle/db/schema';
import type { DashboardAccessEntry } from '@/lib/account/dashboard-access';
import type { MarkdownEditorStatus } from '@bubbles/markdown-editor';
import type { User } from '@supabase/supabase-js';

import { ensureDashboardProfile } from '@/lib/profile/profile';
import { vaultEntryEditorContentSchema } from '@/lib/vault/editor-content';

import { serializeToMdx } from '@bubbles/markdown-editor/serialize-to-mdx';
import { and, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import * as z from 'zod';

import type { VaultTransaction } from './database';
import { appModules } from '@/drizzle/db/schema';
import { lockCategoryPaths } from './category-paths';
import { requireVaultStage, withVault } from './database';
import {
  validateVaultEntryPath,
  VaultEntryPathError,
  vaultEntryPrefix,
} from './entry-path';

const VAULT_APP_MODULE_SLUG = 'vault';
const VAULT_CONTENT_TYPE = 'vault_entry';

const createVaultEntryRequestSchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: z.string().trim().min(1).max(240),
  description: z.string().trim().max(240),
  tags: z.array(z.string().trim().min(1).max(60)).max(20),
  status: z.enum(['published', 'unpublished']),
  editorContent: vaultEntryEditorContentSchema,
  primaryCategoryId: z.string().trim().min(1),
});

const updateVaultEntryRequestSchema = createVaultEntryRequestSchema;

export type CreateVaultEntryInput = z.infer<
  typeof createVaultEntryRequestSchema
>;

/**
 * Bridges validated editor output into the shared JSON column type.
 *
 * The request schema already constrains the payload to a JSON-compatible
 * object graph, so this cast only aligns the editor package type with the DB.
 *
 * @param editorContent Validated editor payload from the create-entry route.
 * @returns JSON value for `content_items.editorContent`.
 */
function toJsonValue(
  editorContent: CreateVaultEntryInput['editorContent']
): JsonValue {
  return editorContent as JsonValue;
}

/**
 * Normalizes free-form tag arrays into a small stable payload.
 *
 * @param tags Raw tag list from the editor form payload.
 * @returns Trimmed, case-insensitively deduplicated tags.
 */
function normalizeVaultEntryTags(tags: string[]) {
  const normalizedTags = new Set<string>();

  for (const tag of tags) {
    const normalizedTag = tag.trim();

    if (!normalizedTag) {
      continue;
    }

    normalizedTags.add(normalizedTag);
  }

  return [...normalizedTags];
}

/**
 * Converts the editor package status into the shared content status enum.
 *
 * @param status Markdown editor status from the package form.
 * @returns Shared content status used in `content_items`.
 */
function toContentStatus(status: MarkdownEditorStatus) {
  return status === 'published' ? 'published' : 'draft';
}

/**
 * Validates the JSON body sent by the create-entry API route.
 *
 * @param value Parsed request JSON body.
 * @returns Safe parse result for the create-entry payload.
 */
export function parseCreateVaultEntryRequest(value: Record<string, unknown>) {
  return createVaultEntryRequestSchema.safeParse({
    ...value,
    tags: Array.isArray(value.tags) ? normalizeVaultEntryTags(value.tags) : [],
  });
}

/**
 * Validates the JSON body sent by the update-entry API route.
 *
 * @param value Parsed request JSON body.
 * @returns Safe parse result for the update-entry payload.
 */
export function parseUpdateVaultEntryRequest(value: Record<string, unknown>) {
  return updateVaultEntryRequestSchema.safeParse({
    ...value,
    tags: Array.isArray(value.tags) ? normalizeVaultEntryTags(value.tags) : [],
  });
}

/** Bootstrap the shared profile without holding an editorial connection. */
async function editorProfile(input: {
  user: User;
  accessEntry: DashboardAccessEntry;
}) {
  requireVaultStage();
  return ensureDashboardProfile({
    user: input.user,
    accessEntry: input.accessEntry,
    githubUsername: input.accessEntry.githubUsername,
  });
}

async function entryCategory(
  tx: VaultTransaction,
  categories: VaultTables['vaultCategories'],
  id: string
) {
  const parent = alias(categories, 'parent');
  const [category] = await tx
    .select({
      slug: categories.slug,
      parentId: categories.parentId,
      parentSlug: parent.slug,
      grandparentId: parent.parentId,
    })
    .from(categories)
    .leftJoin(parent, eq(categories.parentId, parent.id))
    .where(eq(categories.id, id))
    .limit(1);
  return category;
}

/** Insert the article, category assignment and tags under one scoped role. */
export async function createVaultEntry(input: {
  payload: CreateVaultEntryInput;
  user: User;
  accessEntry: DashboardAccessEntry;
}) {
  const profile = await editorProfile(input);
  const normalizedTags = normalizeVaultEntryTags(input.payload.tags);
  return withVault(
    async (
      tx,
      { contentItems, contentItemTags, vaultCategories, vaultEntries }
    ) => {
      await lockCategoryPaths(tx, vaultCategories, 'write-post');
      validateVaultEntryPath(
        input.payload,
        await entryCategory(
          tx,
          vaultCategories,
          input.payload.primaryCategoryId
        )
      );

      const [appModule] = await tx
        .select({ id: appModules.id })
        .from(appModules)
        .where(eq(appModules.slug, VAULT_APP_MODULE_SLUG))
        .limit(1);
      if (!appModule)
        throw new Error('Das Vault-Modul ist nicht eingerichtet.');
      const [createdContentItem] = await tx
        .insert(contentItems)
        .values({
          appModuleId: appModule.id,
          contentType: VAULT_CONTENT_TYPE,
          title: input.payload.title,
          slug: input.payload.slug,
          description: input.payload.description,
          status: toContentStatus(input.payload.status),
          editorContent: toJsonValue(input.payload.editorContent),
          serializedContent: serializeToMdx({
            blocks: input.payload.editorContent.blocks,
          }),
          authorProfileId: profile.id,
          createdByProfileId: profile.id,
          updatedByProfileId: profile.id,
          publishedAt:
            input.payload.status === 'published'
              ? new Date().toISOString()
              : null,
        })
        .returning({
          id: contentItems.id,
          slug: contentItems.slug,
        });

      if (!createdContentItem) {
        throw new Error('Der Content-Eintrag konnte nicht angelegt werden.');
      }

      await tx.insert(vaultEntries).values({
        contentItemId: createdContentItem.id,
        primaryCategoryId: input.payload.primaryCategoryId,
      });

      if (normalizedTags.length > 0) {
        await tx.insert(contentItemTags).values(
          normalizedTags.map((tag) => ({
            contentItemId: createdContentItem.id,
            tag,
          }))
        );
      }

      return createdContentItem;
    }
  );
}

/**
 * Updates an existing Vault entry and its category/tag relations.
 *
 * The original author stays intact, while `updatedByProfileId`, category, tags,
 * and serialized content all follow the latest editor submission.
 *
 * @param input Entry ID plus validated update payload and current dashboard user.
 * @returns The updated content item ID and slug.
 */
export async function updateVaultEntry(input: {
  id: string;
  payload: CreateVaultEntryInput;
  user: User;
  accessEntry: DashboardAccessEntry;
}) {
  const profile = await editorProfile(input);
  const normalizedTags = normalizeVaultEntryTags(input.payload.tags);
  return withVault(
    async (
      tx,
      { contentItems, contentItemTags, vaultCategories, vaultEntries }
    ) => {
      await lockCategoryPaths(tx, vaultCategories, 'write-post');
      const [existingEntry] = await tx
        .select({
          id: contentItems.id,
          authorProfileId: contentItems.authorProfileId,
          createdByProfileId: contentItems.createdByProfileId,
          publishedAt: contentItems.publishedAt,
          slug: contentItems.slug,
          primaryCategoryId: vaultEntries.primaryCategoryId,
        })
        .from(vaultEntries)
        .innerJoin(
          contentItems,
          eq(vaultEntries.contentItemId, contentItems.id)
        )
        .where(eq(contentItems.id, input.id))
        .limit(1);

      if (!existingEntry) {
        throw new Error('Der Vault-Eintrag wurde nicht gefunden.');
      }

      validateVaultEntryPath(
        input.payload,
        await entryCategory(
          tx,
          vaultCategories,
          input.payload.primaryCategoryId
        ),
        existingEntry
      );

      const updatedAt = new Date().toISOString();
      const [updatedContentItem] = await tx
        .update(contentItems)
        .set({
          title: input.payload.title,
          slug: input.payload.slug,
          description: input.payload.description,
          status: toContentStatus(input.payload.status),
          editorContent: toJsonValue(input.payload.editorContent),
          serializedContent: serializeToMdx({
            blocks: input.payload.editorContent.blocks,
          }),
          authorProfileId: existingEntry.authorProfileId,
          createdByProfileId: existingEntry.createdByProfileId,
          updatedByProfileId: profile.id,
          updatedAt,
          publishedAt:
            input.payload.status === 'published'
              ? (existingEntry.publishedAt ?? updatedAt)
              : null,
        })
        .where(eq(contentItems.id, input.id))
        .returning({
          id: contentItems.id,
          slug: contentItems.slug,
        });

      if (!updatedContentItem) {
        throw new Error('Der Vault-Eintrag konnte nicht aktualisiert werden.');
      }

      await tx
        .update(vaultEntries)
        .set({
          primaryCategoryId: input.payload.primaryCategoryId,
          updatedAt,
        })
        .where(eq(vaultEntries.contentItemId, input.id));

      await tx
        .delete(contentItemTags)
        .where(eq(contentItemTags.contentItemId, input.id));

      if (normalizedTags.length > 0) {
        await tx.insert(contentItemTags).values(
          normalizedTags.map((tag) => ({
            contentItemId: input.id,
            tag,
          }))
        );
      }

      return updatedContentItem;
    }
  );
}

/**
 * Resolves the next free duplicate slug for an existing Vault entry.
 *
 * Duplicates stay in the same app-module/type scope, so we probe exact slug
 * candidates until one is free instead of relying on fragile pattern matches.
 *
 * @param sourceSlug Existing Vault slug of the original entry.
 * @returns The first available duplicate slug candidate.
 */
async function resolveDuplicateVaultEntrySlug(
  db: VaultTransaction,
  contentItems: VaultTables['contentItems'],
  sourceSlug: string
) {
  for (let copyIndex = 1; copyIndex < 100; copyIndex += 1) {
    const candidateSlug =
      copyIndex === 1
        ? `${sourceSlug}-kopie`
        : `${sourceSlug}-kopie-${copyIndex}`;
    const [existingSlug] = await db
      .select({
        id: contentItems.id,
      })
      .from(contentItems)
      .innerJoin(appModules, eq(contentItems.appModuleId, appModules.id))
      .where(
        and(
          eq(appModules.slug, VAULT_APP_MODULE_SLUG),
          eq(contentItems.contentType, VAULT_CONTENT_TYPE),
          eq(contentItems.slug, candidateSlug)
        )
      )
      .limit(1);

    if (!existingSlug) {
      return {
        slug: candidateSlug,
        copyIndex,
      };
    }
  }

  throw new Error(
    'Für diese Kopie konnte gerade kein freier Slug erzeugt werden.'
  );
}

/**
 * Creates a new draft copy of an existing Vault entry.
 *
 * The duplicate inherits content, tags, and category context from the source
 * entry, but is always persisted as a fresh draft owned by the current editor.
 *
 * @param input Source entry identifier plus current dashboard identity.
 * @returns The new content item row or `null` when the source does not exist.
 */
export async function duplicateVaultEntry(input: {
  id: string;
  user: User;
  accessEntry: DashboardAccessEntry;
}) {
  const copy = await withVault(
    async (
      db,
      { contentItems, contentItemTags, vaultEntries, vaultCategories }
    ) => {
      const parent = alias(vaultCategories, 'parent');
      const [sourceEntry] = await db
        .select({
          id: contentItems.id,
          title: contentItems.title,
          slug: contentItems.slug,
          description: contentItems.description,
          editorContent: contentItems.editorContent,
          primaryCategoryId: vaultEntries.primaryCategoryId,
          childSlug: vaultCategories.slug,
          topLevelSlug: parent.slug,
        })
        .from(vaultEntries)
        .innerJoin(
          vaultCategories,
          eq(vaultEntries.primaryCategoryId, vaultCategories.id)
        )
        .leftJoin(parent, eq(vaultCategories.parentId, parent.id))
        .innerJoin(
          contentItems,
          eq(vaultEntries.contentItemId, contentItems.id)
        )
        .where(eq(contentItems.id, input.id))
        .limit(1);

      if (!sourceEntry) {
        return null;
      }

      const editorContent = vaultEntryEditorContentSchema.safeParse(
        sourceEntry.editorContent
      );
      if (!editorContent.success) {
        throw new Error('Der gespeicherte Editor-Inhalt ist ungültig.');
      }

      // A legacy URL can omit the category or use a former prefix. Only the
      // new draft takes the current path, which createVaultEntry rechecks under lock.
      const { topLevelSlug, childSlug, slug } = sourceEntry;
      if (!topLevelSlug) {
        throw new VaultEntryPathError(
          'Bitte wähle eine Ober- und eine Unterkategorie.'
        );
      }
      const prefix = vaultEntryPrefix({ topLevelSlug, childSlug });
      const leaf = slug.slice(slug.lastIndexOf('/') + 1);
      const [tagRows, duplicateSlug] = await Promise.all([
        db
          .select({ tag: contentItemTags.tag })
          .from(contentItemTags)
          .where(eq(contentItemTags.contentItemId, input.id))
          .orderBy(contentItemTags.tag),
        resolveDuplicateVaultEntrySlug(db, contentItems, `${prefix}/${leaf}`),
      ]);
      const duplicateTitle =
        duplicateSlug.copyIndex === 1
          ? `${sourceEntry.title} (Kopie)`
          : `${sourceEntry.title} (Kopie ${duplicateSlug.copyIndex})`;

      return {
        title: duplicateTitle,
        slug: duplicateSlug.slug,
        description: sourceEntry.description,
        tags: tagRows.map((tagRow) => tagRow.tag),
        status: 'unpublished' as const,
        editorContent: editorContent.data,
        primaryCategoryId: sourceEntry.primaryCategoryId,
      };
    }
  );
  if (!copy) return null;
  return createVaultEntry({
    payload: copy,
    user: input.user,
    accessEntry: input.accessEntry,
  });
}

/**
 * Deletes one Vault entry and its linked category/tag rows.
 *
 * The shared schema already cascades from `content_items` into `vault_entries`
 * and `content_item_tags`, so the helper only needs to remove the content row
 * after confirming that the requested ID is actually a Vault entry.
 *
 * @param id Content item identifier of the Vault entry.
 * @returns `true` when a Vault entry was removed, otherwise `false`.
 */
export async function deleteVaultEntry(id: string) {
  return withVault(async (db, { contentItems, vaultEntries }) => {
    const [existingEntry] = await db
      .select({
        id: contentItems.id,
      })
      .from(vaultEntries)
      .innerJoin(contentItems, eq(vaultEntries.contentItemId, contentItems.id))
      .where(eq(contentItems.id, id))
      .limit(1);

    if (!existingEntry) {
      return false;
    }

    const deletedRows = await db
      .delete(contentItems)
      .where(eq(contentItems.id, id))
      .returning({
        id: contentItems.id,
      });

    return deletedRows.length > 0;
  });
}
