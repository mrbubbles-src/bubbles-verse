import 'server-only';

import type { ICategories, IVaultEntry } from '@/types/types';
import type { TransactionSql } from 'postgres';

import { headers } from 'next/headers';

import { applicationStage } from '@bubbles/database-access/environment';
import { getCachedBubblesPostgresClient } from '@bubbles/database-access/postgres';
import { categoryIconKey } from '@bubbles/ui/lib/category-icons';

type VaultSchema = 'coding_vault_dev' | 'coding_vault_prod';
type PublishedArticle = Omit<IVaultEntry, 'content'> & {
  serializedContent: string;
};

function isLocalVaultHost(host: string | null) {
  if (!host) return false;
  const port = process.env.PORT;
  const alternate = new URLSearchParams(
    process.env.NEXT_PUBLIC_BUBBLES_DEV_PORTS
  ).get('the-coding-vault');
  const validPort =
    port &&
    alternate === port &&
    /^[1-9]\d{0,4}$/.test(port) &&
    Number(port) <= 65535;

  return ['vault.mrbubbles.test', 'localhost', '127.0.0.1', '[::1]'].some(
    (name) =>
      host === name + ':3001' || (validPort && host === name + ':' + port)
  );
}

/** Use a fixed, read-only role per server target. A preview never inherits local data. */
async function readPublished<T>(
  empty: T,
  query: (tx: TransactionSql, schema: VaultSchema) => Promise<T>
): Promise<T> {
  const stage = applicationStage(process.env);
  if (!stage || process.env.VAULT_CONTENT_ENABLED !== '1') return empty;
  if (stage === 'development') {
    const request = await headers();
    const peer = request.get('x-forwarded-for');
    if (
      !isLocalVaultHost(request.get('host')) ||
      (peer && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(peer))
    )
      return empty;
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl?.trim())
    throw new Error('Datenquelle für den Coding Vault fehlt.');
  const db = getCachedBubblesPostgresClient({
    appKey: 'published-vault-' + stage,
    databaseUrl,
    // At most navigation + article per instance. Bound both the local queue
    // and a stalled pooler after the TCP handshake.
    options: {
      max: 2,
      max_pipeline: 1,
      connect_timeout: 2,
      queue_timeout: 3,
      query_timeout: 2,
      cancel_timeout: 1,
    },
  });
  const result = await db.begin('read only', async (tx) => {
    if (stage === 'development') {
      await tx`set local role bv_vault_dev_reader`;
      return { data: await query(tx, 'coding_vault_dev') };
    }
    await tx`set local role bv_vault_prod_reader`;
    return { data: await query(tx, 'coding_vault_prod') };
  });
  return result.data;
}

type NavigationRow = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  heading?: string;
  headingSlug?: string;
  headingIcon?: string | null;
  sortOrder: number;
  entryId: string;
  title: string;
  entrySlug: string;
};

/** A single join prevents empty and draft-only categories appearing in navigation. */
export function publishedCategories() {
  return readPublished<ICategories[]>([], async (tx, schema) => {
    const rows =
      process.env.NEXT_PUBLIC_VAULT_CATEGORY_ICONS_ENABLED === '1'
        ? await tx<NavigationRow[]>`
      select k.id,k."parentId",k.name,k.slug,k."sortOrder",c.id as "entryId",c.title,c.slug as "entrySlug",
             p.name as heading,p.slug as "headingSlug",p."iconKey" as "headingIcon"
      from ${tx(schema)}.vault_categories k
      join ${tx(schema)}.vault_entries v on k.id=v."primaryCategoryId"
      join ${tx(schema)}.content_items c on c.id=v."contentItemId"
      join ${tx(schema)}.published_category_headers p on p.id=coalesce(k."parentId",k.id)
      where c.status='published'
      order by p."sortOrder",p.name,p.id,k."sortOrder",k.name,k.id,c.title,c.id`
        : await tx<NavigationRow[]>`
      select k.id,k."parentId",k.name,k.slug,k."sortOrder",c.id as "entryId",c.title,c.slug as "entrySlug"
      from ${tx(schema)}.vault_categories k
      join ${tx(schema)}.vault_entries v on k.id=v."primaryCategoryId"
      join ${tx(schema)}.content_items c on c.id=v."contentItemId"
      where c.status='published'
      order by k."sortOrder",k.name,k.id,c.title,c.id`;
    const groups = new Map<string, ICategories>();
    for (const row of rows) {
      let category = groups.get(row.id);
      if (!category) {
        category = {
          id: row.id,
          parentId: row.parentId,
          name: row.name,
          slug: row.slug,
          order: row.sortOrder,
          iconKey: row.parentId
            ? undefined
            : categoryIconKey(row.headingIcon, row.slug),
          parent:
            row.parentId && row.heading && row.headingSlug
              ? {
                  name: row.heading,
                  icon: categoryIconKey(row.headingIcon, row.headingSlug),
                }
              : undefined,
          vaultEntries: [],
        };
        groups.set(row.id, category);
      }
      category.vaultEntries?.push({
        id: row.entryId,
        title: row.title,
        slug: row.entrySlug,
        published: true,
      });
    }
    return [...groups.values()];
  });
}

/** Only the server-generated Markdown and public author fields leave the query. */
export function publishedArticle(slug: string) {
  if (!slug || slug.length > 240) return Promise.resolve(null);
  return readPublished<PublishedArticle | null>(null, async (tx, schema) => {
    const [row] = await tx<
      {
        title: string;
        description: string;
        serializedContent: string;
        createdAt: Date;
        updatedAt: Date;
        displayName: string;
        avatarUrl: string | null;
      }[]
    >`
      select c.title,c.description,c."serializedContent",c."createdAt",c."updatedAt",
        p."displayName",p."avatarUrl"
      from ${tx(schema)}.content_items c
      join ${tx(schema)}.vault_entries v on v."contentItemId"=c.id
      join public.profiles p on p.id=c."authorProfileId"
      where c.status='published' and c.slug=${slug}
      limit 1`;
    if (!row) return null;
    return {
      title: row.title,
      description: row.description,
      serializedContent: row.serializedContent,
      published: true,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
      author: { name: row.displayName, avatar: row.avatarUrl ?? undefined },
    };
  });
}
