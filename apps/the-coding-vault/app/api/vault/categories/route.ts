import {
  dashboardVaultEnabled,
  isDatabaseFallbackEnabled,
} from '@/lib/runtime-fallbacks';

import { NextResponse } from 'next/server';

export async function GET() {
  if (dashboardVaultEnabled) {
    const { publishedCategories } = await import('@/lib/published-vault');
    const categories = await publishedCategories();
    return NextResponse.json(
      categories.map(({ id, name, slug, order, iconKey }) => ({
        id,
        name,
        slug,
        order,
        iconKey,
      })),
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }
  if (isDatabaseFallbackEnabled) {
    // FALLBACK(no-db): Expose an empty category list while the DB is offline.
    return NextResponse.json([], {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  const { db } = await import('@/drizzle/db/index');
  const { categories, vaultEntries } = await import('@/drizzle/db/schema');
  const { and, eq, exists } = await import('drizzle-orm');
  const dbCategories = await db
    .select()
    .from(categories)
    .where(
      exists(
        db
          .select({ id: vaultEntries.id })
          .from(vaultEntries)
          .where(
            and(
              eq(vaultEntries.categoryId, categories.id),
              eq(vaultEntries.published, true)
            )
          )
      )
    )
    .orderBy(categories.order);

  return NextResponse.json(dbCategories, {
    headers: {
      'Cache-Control': 'private, no-store',
    },
  });
}
