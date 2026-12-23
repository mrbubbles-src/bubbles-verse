import { getVaultEntryBySlug } from '@/lib/db';
import {
  articleCopy,
  brand,
  home,
  library,
  translatedPage,
} from '@/lib/social';

import { appCard } from '@bubbles/social-cards/render';
import { isLanguage } from '@bubbles/ui/lib/languages';

/** Verify publication on every article request. A withdrawn article has no image. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug?: string[] }> }
) {
  const { slug: parts = [] } = await params;
  const language = isLanguage(parts[0]) ? parts[0] : 'de';
  const slug = isLanguage(parts[0]) ? parts.slice(1) : parts;
  if (slug.length > 0 && slug[0] !== 'vault')
    return new Response(null, { status: 404 });
  const article = slug.length > 1;
  const copy = article
    ? articleCopy(await getVaultEntryBySlug(slug.slice(1).join('/')), language)
    : translatedPage(slug.length ? library : home, language);
  if (!copy)
    return new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  return appCard(brand, copy, article);
}
