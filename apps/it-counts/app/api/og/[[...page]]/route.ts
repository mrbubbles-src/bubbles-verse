import { brand, pages } from '@/lib/social';

import { pageParams, selectPage } from '@bubbles/social-cards/metadata';
import { appCard } from '@bubbles/social-cards/render';

export const dynamicParams = false;
export function generateStaticParams() {
  return pageParams(pages);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page?: string[] }> }
) {
  const copy = selectPage(pages, (await params).page);
  if (!copy) return new Response(null, { status: 404 });
  return appCard(brand, copy);
}
