import { revalidateTag } from 'next/cache';

import {
  acceptsProjectSync,
  projectStage,
} from '@bubbles/website-content/sync';

/** Invalidate only the Website content tag. No caller-supplied path, query or tag. */
export async function POST(request: Request) {
  const stage = projectStage(process.env);
  if (
    !stage ||
    !acceptsProjectSync(request, stage, process.env.WEBSITE_SYNC_SECRET)
  )
    return new Response(null, { status: 403 });
  revalidateTag('website:content', { expire: 0 });
  return new Response(null, { status: 204 });
}
