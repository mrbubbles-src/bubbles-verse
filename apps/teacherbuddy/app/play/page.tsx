import { metadataFor } from '@/lib/social';

import QuizPlayCardSkeleton from '@/components/loading/quiz-play-card-skeleton';
import QuizPlayCard from '@/components/play/quiz-play-card';

export const metadata = metadataFor('play');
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
