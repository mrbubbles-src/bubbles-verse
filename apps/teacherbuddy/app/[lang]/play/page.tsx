import { metadataFor } from '@/lib/social';

import QuizPlayCardSkeleton from '@/components/loading/quiz-play-card-skeleton';
import QuizPlayCard from '@/components/play/quiz-play-card';
import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  return metadataFor('play', (await getCopy()).language);
}
/**
 * Renders the live quiz play route.
 * Shows the play card and fallback skeleton for pre-hydration rendering.
 */
export default function Page() {
  return (
    <div className="mx-auto max-w-6xl">
      <QuizPlayCard skeleton={<QuizPlayCardSkeleton />} />
    </div>
  );
}
