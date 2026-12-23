import { metadataFor } from '@/lib/social';

import BreakoutGroupsCard from '@/components/breakout/breakout-groups-card';
import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  return metadataFor('breakout-rooms', (await getCopy()).language);
}

/**
 * Renders the breakout room generator workflow.
 * Lets teachers generate and copy randomized student groups.
 */
export default function Page() {
  return (
    <div className="mx-auto max-w-6xl">
      <BreakoutGroupsCard />
    </div>
  );
}
