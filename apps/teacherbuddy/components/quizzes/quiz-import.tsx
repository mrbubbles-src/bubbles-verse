'use client';

import type { Question } from '@/lib/models';
import type { ImportedQuizDraft } from '@/lib/quiz-import';

import { readSelection } from '@/lib/file-import';
import { parseQuizImportPayload } from '@/lib/quiz-import';
import { createUuid } from '@/lib/uuid';

import { useState } from 'react';

import { toast } from '@bubbles/ui/lib/sonner';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldSeparator,
} from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';

import { useAppStore } from '@/context/app-store';
import { useCopy } from '@/i18n/client';

type InputChangeEvent = Parameters<
  NonNullable<React.ComponentProps<'input'>['onChange']>
>[0];

/** Validate imported quizzes, handing one draft to the editor or saving a validated batch. */
export function QuizImport({
  importNotice,
  setImportNotice,
  onDraft,
}: {
  importNotice: string | null;
  setImportNotice: (notice: string | null) => void;
  onDraft: (draft: ImportedQuizDraft, questions: Question[]) => void;
}) {
  const { t } = useCopy();

  const { actions } = useAppStore();
  const [importError, setImportError] = useState<string | null>(null);
  /**
   * Imports a quiz JSON file into the current draft title and question list.
   *
   * @param event - File input change event carrying the selected `.json` file.
   * @returns A promise that resolves after file validation and draft updates.
   */
  const handleQuizFileImport = async (event: InputChangeEvent) => {
    try {
      const selection = await readSelection(event.currentTarget);
      if (!selection) return;
      const result = parseQuizImportPayload(selection.text);
      if (result.status === 'invalid-json') {
        const message = t(
          'Invalid JSON file. Please check the format and try again.'
        );
        setImportError(message);
        setImportNotice(null);
        toast.error(message);
        return;
      }
      if (result.status === 'invalid-schema') {
        const message = t(
          'Import must match quiz objects with title and questions[{prompt,answer}].'
        );
        setImportError(message);
        setImportNotice(null);
        toast.error(message);
        return;
      }
      if (result.drafts.length > 1) {
        for (const draft of result.drafts) {
          const nextQuestions: Question[] = draft.questions.map((question) => ({
            id: createUuid(),
            prompt: question.prompt,
            answer: question.answer,
          }));
          actions.createQuiz(draft.title, nextQuestions, draft.description);
        }
        const message = t(
          'Saved {0} quizzes from file. The last imported quiz is selected.',
          result.drafts.length
        );
        setImportError(null);
        setImportNotice(message);
        toast.success(message);
        return;
      }

      const singleDraft = result.drafts[0];
      if (!singleDraft) {
        const message = t('Import did not contain a valid quiz draft.');
        setImportError(message);
        setImportNotice(null);
        toast.error(message);
        return;
      }
      const importedQuestions: Question[] = singleDraft.questions.map(
        (question) => ({
          id: createUuid(),
          prompt: question.prompt,
          answer: question.answer,
        })
      );

      onDraft(singleDraft, importedQuestions);
      setImportError(null);
      const draftMessage = t(
        'Loaded {0} into the draft. Click "Save Quiz" to keep it.',
        t(
          importedQuestions.length === 1 ? '{0} question' : '{0} questions',
          importedQuestions.length
        )
      );
      setImportNotice(draftMessage);
      toast.success(t('Loaded quiz into draft. Not saved yet.'));
    } catch {
      const message = t('Could not read the file. Please try again.');
      setImportError(message);
      setImportNotice(null);
      toast.error(message);
    }
  };

  return (
    <>
      {' '}
      <FieldSeparator>{t('Import')}</FieldSeparator>
      <Field>
        <FieldLabel htmlFor="quiz-import-file" className="text-lg/relaxed">
          {t('Import quiz from JSON')}
        </FieldLabel>
        <FieldContent className="gap-2">
          <Input
            id="quiz-import-file"
            type="file"
            accept=".json,application/json"
            onChange={handleQuizFileImport}
            className="h-10 max-w-full text-base/relaxed file:my-1 file:mr-5 file:cursor-pointer file:rounded-md file:border-accent/50 file:bg-accent/10 file:px-5 file:text-base/relaxed file:text-muted-foreground/70"
          />
          <FieldDescription className="text-base/relaxed text-muted-foreground/70">
            {t(
              'Import one quiz object or an array of quiz objects. Each quiz needs'
            )}{' '}
            <code>title</code>
            {t(', optional')} <code>description</code>
            {t(', and')} <code>questions</code> {t('with')} <code>prompt</code>{' '}
            {t('and')} <code>answer</code>
            {t(
              '. Single quiz files load into your draft (not saved until you click Save Quiz). Arrays save quizzes right away.'
            )}
          </FieldDescription>
          <pre className="overflow-x-auto rounded-md border border-border/60 bg-background/40 p-3 text-sm/relaxed text-foreground">
            {`{
  "title": "Math Quiz",
  "description": "Optional",
  "questions": [
    { "prompt": "What is 2 + 2?", "answer": "4" }
  ]
}`}
          </pre>
          {importError ? <FieldError>{importError}</FieldError> : null}
          {importNotice ? (
            <p className="text-base/relaxed text-muted-foreground">
              {importNotice}
            </p>
          ) : null}
        </FieldContent>
      </Field>
    </>
  );
}
