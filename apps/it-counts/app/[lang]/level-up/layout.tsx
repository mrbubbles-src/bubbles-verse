import type { ReactNode } from 'react';

import { metadataFor } from '@/lib/social';

import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  return metadataFor('level-up', (await getCopy()).language);
}

/** The page reads local activity in the browser. Shared links always use public copy. */
export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
