import type { VaultTables } from '@/drizzle/db/editorial';
import type { VaultEntryCategoryOption } from '@/lib/vault/category-tree';
import type {
  MarkdownEditorContentData,
  MarkdownEditorStatus,
} from '@bubbles/markdown-editor';

import {
  DASHBOARD_CACHE_PROFILE,
  DASHBOARD_CACHE_TAGS,
} from '@/lib/cache/tags';
import { formatDashboardDate } from '@/lib/dashboard/dates';
import { listVaultCategories } from '@/lib/vault/categories';
import {
  buildVaultCategoryTree,
  vaultCategoryOptions,
} from '@/lib/vault/category-tree';
import { withVault } from '@/lib/vault/database';
import { getVaultEntryPreviewHref as getVaultEntryDashboardPreviewHref } from '@/lib/vault/entry-drafts';

import { cacheLife, cacheTag } from 'next/cache';

import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';

export {
  createVaultEntry,
  deleteVaultEntry,
  duplicateVaultEntry,
  parseCreateVaultEntryRequest,
  parseUpdateVaultEntryRequest,
  updateVaultEntry,
  type CreateVaultEntryInput,
} from './entry-writes';

const VAULT_ENTRY_PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

export type { VaultEntryCategoryOption } from './category-tree';

export type VaultEntryListItem = {
  id: string;
  title: string;
  slug: string;
  description: string;
  status: 'draft' | 'published';
  categoryId: string;
  categoryLabel: string;
  tags: string[];
  updatedAt: string;
  updatedAtLabel: string;
  previewHref: string | null;
};

export type VaultEntryListFilterStatus = 'all' | 'draft' | 'published';
export type VaultEntryListPageSize =
  (typeof VAULT_ENTRY_PAGE_SIZE_OPTIONS)[number];

export type VaultEntryListFilters = {
  query: string;
  status: VaultEntryListFilterStatus;
  categoryId: string | null;
  tags?: readonly string[];
  page: number;
  pageSize: VaultEntryListPageSize;
};

type EntryCriteria = Omit<VaultEntryListFilters, 'page' | 'pageSize'>;

export type VaultEntryListSummary = {
  totalEntries: number;
  draftEntries: number;
  publishedEntries: number;
};

export type VaultEntryListPagination = {
  page: number;
  pageSize: VaultEntryListPageSize;
  totalItems: number;
  totalPages: number;
  showPagination: boolean;
  pageSizeOptions: readonly VaultEntryListPageSize[];
};

export type VaultEntryInitialData = {
  id: string;
  title: string;
  slug: string;
  description: string;
  tags: string[];
  status: MarkdownEditorStatus;
  primaryCategoryId: string;
  editorContent: MarkdownEditorContentData;
};

export type VaultEntryPreviewData = {
  slug: string;
  id: string;
  title: string;
  description: string;
  serializedContent: string;
};

/**
 * Checks whether a JSON value still matches the markdown-editor content shape.
 *
 * The dashboard stores EditorJS output inside a generic JSON column, so edit
 * mode narrows the loaded value back to the editor package contract.
 *
 * @param value JSON payload loaded from `content_items.editorContent`.
 * @returns `true` when the value looks like valid editor content.
 */
function isMarkdownEditorContentData(
  value: unknown
): value is MarkdownEditorContentData {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'blocks' in value &&
    Array.isArray(value.blocks)
  );
}

/**
 * Builds the category-select model used by the Vault entry editor.
 *
 * Top-level categories and child categories are flattened into one list while
 * still preserving the slug path context needed by the shared editor form.
 *
 * @returns Ordered category options for the create-entry page.
 */
export async function listVaultEntryCategoryOptions(): Promise<
  VaultEntryCategoryOption[]
> {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(DASHBOARD_CACHE_TAGS.vaultCategories);

  const categories = await listVaultCategories();
  const tree = buildVaultCategoryTree(
    categories.map((category) => ({
      ...category,
      entryCount: 0,
    }))
  );
  return vaultCategoryOptions(tree);
}

async function listVaultTags() {
  'use cache';
  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(DASHBOARD_CACHE_TAGS.vaultEntries);
  return withVault(async (db, { contentItemTags, vaultEntries }) => {
    const rows = await db
      .selectDistinct({ tag: contentItemTags.tag })
      .from(contentItemTags)
      .innerJoin(
        vaultEntries,
        eq(vaultEntries.contentItemId, contentItemTags.contentItemId)
      )
      .orderBy(contentItemTags.tag);
    return rows.map(({ tag }) => tag);
  });
}

/**
 * Loads the data needed for the create-entry page.
 *
 * @returns Category options plus slug context for the editor wrapper.
 */
export async function getVaultEntryCreationModel() {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(
    DASHBOARD_CACHE_TAGS.vaultCategories,
    DASHBOARD_CACHE_TAGS.vaultEntries
  );

  const [categories, tagSuggestions] = await Promise.all([
    listVaultEntryCategoryOptions(),
    listVaultTags(),
  ]);
  return { categories, tagSuggestions };
}

/**
 * Normalizes the page-size query parameter to one supported table size.
 *
 * @param value Raw page size query value from the current request.
 * @returns One of the supported dashboard table sizes.
 */
export function normalizeVaultEntryListPageSize(
  value: string | null | undefined
): VaultEntryListPageSize {
  const normalizedValue = Number(value);

  return VAULT_ENTRY_PAGE_SIZE_OPTIONS.includes(
    normalizedValue as VaultEntryListPageSize
  )
    ? (normalizedValue as VaultEntryListPageSize)
    : 20;
}

/**
 * Builds the public preview target for one Vault entry when the public app URL
 * is available in the dashboard environment.
 *
 * @param slug Published entry slug from the shared content row.
 * @returns Public entry URL or `null` when preview wiring is not configured.
 */
export function getVaultEntryPreviewHref(slug: string) {
  const baseUrl =
    process.env.NEXT_PUBLIC_CODING_VAULT_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_VAULT_APP_URL?.trim() ||
    '';

  if (!baseUrl) {
    return null;
  }

  return `${baseUrl.replace(/\/$/, '')}/vault/${slug}`;
}

/**
 * Collects the stable where clauses shared by Vault entry list queries.
 *
 * @param filters Normalized list filters without pagination data.
 * @returns Drizzle predicates for search, status, and category filters.
 */
function buildVaultEntryListWhereClauses(
  { contentItems, vaultEntries, vaultCategories, contentItemTags }: VaultTables,
  filters: EntryCriteria
) {
  return [
    filters.status === 'all' ? null : eq(contentItems.status, filters.status),
    filters.categoryId === null
      ? null
      : or(
          eq(vaultEntries.primaryCategoryId, filters.categoryId),
          eq(vaultCategories.parentId, filters.categoryId)
        ),
    // Require every selected tag without multiplying rows or totals.
    ...(filters.tags ?? []).map(
      (tag) => sql<boolean>`exists (
        select 1 from ${contentItemTags}
        where ${contentItemTags.contentItemId} = ${contentItems.id}
          and lower(${contentItemTags.tag}) = lower(${tag})
      )`
    ),
    filters.query ? ilike(contentItems.title, `%${filters.query}%`) : null,
  ].filter((clause) => clause !== null);
}

/**
 * Loads the grouped entry totals for the current list filters.
 *
 * @param filters Normalized list filters without pagination data.
 * @returns Totals for all matches plus their draft/published split.
 */
export async function getVaultEntryListSummary(
  filters: EntryCriteria
): Promise<VaultEntryListSummary> {
  return withVault(async (db, tables) => {
    const { contentItems, vaultEntries } = tables;
    const whereClauses = buildVaultEntryListWhereClauses(tables, filters);
    const counts = db
      .select({
        status: contentItems.status,
        total: count(),
      })
      .from(vaultEntries)
      .innerJoin(contentItems, eq(vaultEntries.contentItemId, contentItems.id));
    const summaryQuery = (
      filters.categoryId
        ? counts.innerJoin(
            tables.vaultCategories,
            eq(vaultEntries.primaryCategoryId, tables.vaultCategories.id)
          )
        : counts
    ).groupBy(contentItems.status);
    const rows =
      whereClauses.length > 0
        ? await summaryQuery.where(and(...whereClauses))
        : await summaryQuery;
    const summary = rows.reduce<VaultEntryListSummary>(
      (currentSummary, row) => ({
        totalEntries: currentSummary.totalEntries + row.total,
        draftEntries:
          row.status === 'draft'
            ? currentSummary.draftEntries + row.total
            : currentSummary.draftEntries,
        publishedEntries:
          row.status === 'published'
            ? currentSummary.publishedEntries + row.total
            : currentSummary.publishedEntries,
      }),
      {
        totalEntries: 0,
        draftEntries: 0,
        publishedEntries: 0,
      }
    );

    return summary;
  });
}

/**
 * Loads the current entry rows with an optional offset/limit window.
 *
 * @param filters Normalized list filters without pagination data.
 * @param options Optional pagination window for the list table.
 * @returns Sorted Vault rows for the requested window.
 */
async function queryVaultEntryRows(
  filters: EntryCriteria,
  options?: {
    limit?: number;
    offset?: number;
    includeTags?: boolean;
  }
) {
  return withVault(async (db, tables) => {
    const { contentItems, vaultEntries, vaultCategories, contentItemTags } =
      tables;
    const whereClauses = buildVaultEntryListWhereClauses(tables, filters);
    const baseQuery = db
      .select({
        id: contentItems.id,
        title: contentItems.title,
        slug: contentItems.slug,
        description: contentItems.description,
        status: contentItems.status,
        updatedAt: contentItems.updatedAt,
        categoryId: vaultCategories.id,
        categoryName: vaultCategories.name,
        // A correlated array keeps the page window at one row per post.
        ...(options?.includeTags
          ? {
              tags: sql<string[]>`array(
            select ${contentItemTags.tag} from ${contentItemTags}
            where ${contentItemTags.contentItemId} = ${contentItems.id}
            order by ${contentItemTags.tag}
          )`,
            }
          : {}),
      })
      .from(vaultEntries)
      .innerJoin(contentItems, eq(vaultEntries.contentItemId, contentItems.id))
      .innerJoin(
        vaultCategories,
        eq(vaultEntries.primaryCategoryId, vaultCategories.id)
      );
    const orderedQuery =
      whereClauses.length > 0
        ? baseQuery
            .where(and(...whereClauses))
            .orderBy(desc(contentItems.updatedAt))
        : baseQuery.orderBy(desc(contentItems.updatedAt));
    const rows =
      typeof options?.limit === 'number'
        ? options.offset && options.offset > 0
          ? await orderedQuery.limit(options.limit).offset(options.offset)
          : await orderedQuery.limit(options.limit)
        : await orderedQuery;

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      description: row.description,
      status: row.status,
      categoryId: row.categoryId,
      categoryLabel: row.categoryName,
      tags: row.tags ?? [],
      updatedAt: row.updatedAt,
      updatedAtLabel: formatDashboardDate(row.updatedAt),
      previewHref: getVaultEntryDashboardPreviewHref({
        id: row.id,
        mode: 'edit',
      }),
    }));
  });
}

/**
 * Normalizes URL-driven list filters for the Vault entry overview.
 *
 * The page keeps filters in the query string so editorial states are shareable
 * and survive reloads.
 *
 * @param searchParams Page-level search params from the Next.js route.
 * @returns A stable filter object with defaults applied.
 */
export function parseVaultEntryListFilters(searchParams: {
  [key: string]: string | string[] | undefined;
}): VaultEntryListFilters {
  const rawQuery = searchParams.query;
  const rawStatus = searchParams.status;
  const rawCategoryId = searchParams.categoryId;
  const rawPage = searchParams.page;
  const rawPageSize = searchParams.pageSize;
  const queryValue = Array.isArray(rawQuery) ? rawQuery[0] : rawQuery;
  const statusValue = Array.isArray(rawStatus) ? rawStatus[0] : rawStatus;
  const categoryIdValue = Array.isArray(rawCategoryId)
    ? rawCategoryId[0]
    : rawCategoryId;
  const pageValue = Array.isArray(rawPage) ? rawPage[0] : rawPage;
  const pageSizeValue = Array.isArray(rawPageSize)
    ? rawPageSize[0]
    : rawPageSize;
  const normalizedStatus: VaultEntryListFilterStatus =
    statusValue === 'draft' || statusValue === 'published'
      ? statusValue
      : 'all';
  const normalizedCategoryId = categoryIdValue?.trim();
  const normalizedPage = Number(pageValue);
  const tags = new Map<string, string>();
  const rawTags = searchParams.tag;
  for (const raw of Array.isArray(rawTags) ? rawTags : [rawTags]) {
    const tag = raw?.trim();
    if (!tag || tag.length > 60 || tag.includes('\0')) continue;
    const key = tag.toLowerCase();
    if (!tags.has(key)) tags.set(key, tag);
    if (tags.size === 20) break;
  }

  return {
    query: queryValue?.trim().slice(0, 120) ?? '',
    status: normalizedStatus,
    ...(tags.size ? { tags: [...tags.values()] } : {}),
    categoryId:
      normalizedCategoryId && normalizedCategoryId !== 'all'
        ? normalizedCategoryId
        : null,
    page:
      Number.isFinite(normalizedPage) && normalizedPage >= 1
        ? Math.floor(normalizedPage)
        : 1,
    pageSize: normalizeVaultEntryListPageSize(pageSizeValue),
  };
}

/**
 * Loads the editorial list model for the Vault entry overview.
 *
 * @returns Recently updated Vault entries with category labels.
 */
export async function getVaultEntries(
  filters: Omit<VaultEntryListFilters, 'pageSize'> & { pageSize: number } = {
    query: '',
    status: 'all',
    categoryId: null,
    page: 1,
    pageSize: 20,
  }
): Promise<VaultEntryListItem[]> {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(
    DASHBOARD_CACHE_TAGS.vaultEntries,
    DASHBOARD_CACHE_TAGS.vaultCategories
  );

  return queryVaultEntryRows(filters, {
    limit: filters.pageSize,
    offset: (filters.page - 1) * filters.pageSize,
  });
}

/**
 * Loads the full list-page model for `/vault/entries`.
 *
 * @param filters Normalized list filters from the current request.
 * @returns Entries plus available category options for the filter UI.
 */
export async function getVaultEntryListPageModel(
  filters: VaultEntryListFilters
) {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(
    DASHBOARD_CACHE_TAGS.vaultEntries,
    DASHBOARD_CACHE_TAGS.vaultCategories
  );

  const [summary, categories] = await Promise.all([
    getVaultEntryListSummary({ ...filters, status: 'all' }),
    listVaultEntryCategoryOptions(),
  ]);
  const totalItems =
    filters.status === 'published'
      ? summary.publishedEntries
      : filters.status === 'draft'
        ? summary.draftEntries
        : summary.totalEntries;
  const totalPages =
    totalItems === 0 ? 1 : Math.ceil(totalItems / filters.pageSize);
  const currentPage = Math.min(filters.page, totalPages);
  const offset = (currentPage - 1) * filters.pageSize;
  const entries = await queryVaultEntryRows(filters, {
    limit: filters.pageSize,
    offset,
    includeTags: true,
  });

  return {
    entries,
    categories,
    filters: {
      ...filters,
      page: currentPage,
    },
    summary,
    pagination: {
      page: currentPage,
      pageSize: filters.pageSize,
      totalItems,
      totalPages,
      showPagination: totalItems > filters.pageSize,
      pageSizeOptions: VAULT_ENTRY_PAGE_SIZE_OPTIONS,
    },
  };
}

/**
 * Loads one Vault entry with all editor metadata needed for edit mode.
 *
 * @param id Content item identifier of the Vault entry.
 * @returns Edit model or `null` when the entry does not exist.
 */
export async function getVaultEntryInitialData(
  id: string
): Promise<VaultEntryInitialData | null> {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(
    DASHBOARD_CACHE_TAGS.vaultEntries,
    DASHBOARD_CACHE_TAGS.vaultEntry(id)
  );

  return withVault(
    async (db, { contentItems, contentItemTags, vaultEntries }) => {
      const [entry] = await db
        .select({
          id: contentItems.id,
          title: contentItems.title,
          slug: contentItems.slug,
          description: contentItems.description,
          status: contentItems.status,
          editorContent: contentItems.editorContent,
          primaryCategoryId: vaultEntries.primaryCategoryId,
        })
        .from(vaultEntries)
        .innerJoin(
          contentItems,
          eq(vaultEntries.contentItemId, contentItems.id)
        )
        .where(eq(contentItems.id, id))
        .limit(1);

      if (!entry) {
        return null;
      }

      if (!isMarkdownEditorContentData(entry.editorContent)) {
        throw new Error('Der gespeicherte Editor-Inhalt ist ungültig.');
      }

      const tagRows = await db
        .select({
          tag: contentItemTags.tag,
        })
        .from(contentItemTags)
        .where(eq(contentItemTags.contentItemId, id))
        .orderBy(contentItemTags.tag);

      return {
        id: entry.id,
        title: entry.title,
        slug: entry.slug,
        description: entry.description,
        tags: tagRows.map((tagRow) => tagRow.tag),
        status: entry.status === 'published' ? 'published' : 'unpublished',
        primaryCategoryId: entry.primaryCategoryId,
        editorContent: entry.editorContent,
      };
    }
  );
}

/**
 * Loads the data needed for the edit-entry page.
 *
 * @param id Content item identifier of the Vault entry.
 * @returns Category options plus the current entry state, or `null`.
 */
export async function getVaultEntryEditModel(id: string) {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(
    DASHBOARD_CACHE_TAGS.vaultEntries,
    DASHBOARD_CACHE_TAGS.vaultEntry(id),
    DASHBOARD_CACHE_TAGS.vaultCategories
  );

  const [categories, initialData, tagSuggestions] = await Promise.all([
    listVaultEntryCategoryOptions(),
    getVaultEntryInitialData(id),
    listVaultTags(),
  ]);

  if (!initialData) {
    return null;
  }

  return {
    categories,
    initialData,
    tagSuggestions,
  };
}

/**
 * Loads the persisted fallback state for the full-page Vault preview route.
 *
 * The preview page prefers unsaved browser drafts when they exist, but still
 * needs a server-fetched baseline so opening the route directly remains useful.
 *
 * @param id Content item identifier of the Vault entry.
 * @returns Stored preview data or `null` when the entry does not exist.
 */
export async function getVaultEntryPreviewData(
  id: string
): Promise<VaultEntryPreviewData | null> {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(
    DASHBOARD_CACHE_TAGS.vaultEntries,
    DASHBOARD_CACHE_TAGS.vaultEntry(id)
  );

  const [entry] = await withVault((db, { contentItems, vaultEntries }) =>
    db
      .select({
        id: contentItems.id,
        slug: contentItems.slug,
        title: contentItems.title,
        description: contentItems.description,
        serializedContent: contentItems.serializedContent,
      })
      .from(vaultEntries)
      .innerJoin(contentItems, eq(vaultEntries.contentItemId, contentItems.id))
      .where(eq(contentItems.id, id))
      .limit(1)
  );

  if (!entry) {
    return null;
  }

  return entry;
}
