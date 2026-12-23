import { metadataFor } from '@/lib/social';

import QuizEditorSkeleton from '@/components/loading/quiz-editor-skeleton';
import QuizEditor from '@/components/quizzes/quiz-editor';
import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  return metadataFor('quizzes', (await getCopy()).language);
}
/**
 * Renders the quiz authoring route.
 * Provides the editor workflow with a skeleton shown before hydration.
 */
export default function Page() {
  return <QuizEditor skeleton={<QuizEditorSkeleton />} />;
}
