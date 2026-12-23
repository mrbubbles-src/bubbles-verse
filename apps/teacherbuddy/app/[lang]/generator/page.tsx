import { metadataFor } from '@/lib/social';

import React from 'react';

import GeneratorCard from '@/components/generator/generator-card';
import GeneratorCardSkeleton from '@/components/loading/generator-card-skeleton';
import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  return metadataFor('generator', (await getCopy()).language);
}

/**
 * Renders the random student generator workflow.
 * Displays the generator card with a server-rendered loading fallback.
 */
export default function Page() {
  return (
    <div className="mx-auto max-w-6xl">
      <GeneratorCard skeleton={<GeneratorCardSkeleton />} />
    </div>
  );
}
