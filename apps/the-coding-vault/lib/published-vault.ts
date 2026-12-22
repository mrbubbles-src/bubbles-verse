import 'server-only';

import type { ICategories, IVaultEntry } from '@/types/types';
import type { TransactionSql } from 'postgres';

import { headers } from 'next/headers';

import { applicationStage } from '@bubbles/database-access/environment';
import { getCachedBubblesPostgresClient } from '@bubbles/database-access/postgres';

type VaultSchema = 'coding_vault_dev' | 'coding_vault_prod';
type PublishedArticle = Omit<IVaultEntry, 'content'> & {
  serializedContent: string;
};

const localHosts = new Set([
  'vault.mrbubbles.test:3001',
  'localhost:3001',
  '127.0.0.1:3001',
  '[::1]:3001',
]);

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
      !localHosts.has(request.get('host') ?? '') ||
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
  sortOrder: number;
  entryId: string;
  title: string;
  entrySlug: string;
};

/** A single join prevents empty and draft-only categories appearing in navigation. */
export function publishedCategories() {
  return readPublished<ICategories[]>([], async (tx, schema) => {
    const rows = await tx<NavigationRow[]>`
      select k.id,k.name,k.slug,k."sortOrder",c.id as "entryId",c.title,c.slug as "entrySlug"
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
          name: row.name,
          slug: row.slug,
          order: row.sortOrder,
          iconKey: 'folder',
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
