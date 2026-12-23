import { brand, catalog, pages } from '@/lib/social';

import {
  localizedPageParams,
  selectLocalizedPage,
} from '@bubbles/social-cards/metadata';
import { appCard } from '@bubbles/social-cards/render';

export const dynamicParams = false;
export function generateStaticParams() {
  return localizedPageParams(pages);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page?: string[] }> }
) {
  const copy = selectLocalizedPage(catalog, (await params).page);
  if (!copy) return new Response(null, { status: 404 });
  return appCard(brand, copy);
}
