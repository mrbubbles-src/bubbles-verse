import type { ReactNode } from 'react';

import { metadataFor } from '@/lib/social';

export const metadata = metadataFor('level-up');

/** The page reads local activity in the browser. Shared links always use public copy. */
export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
