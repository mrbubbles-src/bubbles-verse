import { getVaultEntryBySlug } from '@/lib/db';
import { articleCopy, brand, home, library } from '@/lib/social';

import { appCard } from '@bubbles/social-cards/render';

/** Verify publication on every article request. A withdrawn article has no image. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug?: string[] }> }
) {
  const { slug = [] } = await params;
  if (slug.length > 0 && slug[0] !== 'vault')
    return new Response(null, { status: 404 });
  const article = slug.length > 1;
  const copy = article
    ? articleCopy(await getVaultEntryBySlug(slug.slice(1).join('/')))
    : slug.length
      ? library
      : home;
  if (!copy)
    return new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  return appCard(brand, copy, article);
}
