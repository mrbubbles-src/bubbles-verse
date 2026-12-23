import { metadataFor } from '@/lib/social';

import BreakoutGroupsCard from '@/components/breakout/breakout-groups-card';

export const metadata = metadataFor('breakout-rooms');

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
