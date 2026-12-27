import type { ReactNode } from 'react';

import { metadataFor } from '@/lib/social';

import { ActivitySnapshot } from '@/components/shared/activity-snapshot';
import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  return metadataFor('history', (await getCopy()).language);
}

/** The page reads local activity in the browser. Shared links always use public copy. */
export default function Layout({ children }: { children: ReactNode }) {
  return <ActivitySnapshot history>{children}</ActivitySnapshot>;
}
