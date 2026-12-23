import { metadataFor } from '@/lib/social';

import QuizEditorSkeleton from '@/components/loading/quiz-editor-skeleton';
import QuizEditor from '@/components/quizzes/quiz-editor';

export const metadata = metadataFor('quizzes');
/**
 * Renders the quiz authoring route.
 * Provides the editor workflow with a skeleton shown before hydration.
 */
export default function Page() {
  return <QuizEditor skeleton={<QuizEditorSkeleton />} />;
}
