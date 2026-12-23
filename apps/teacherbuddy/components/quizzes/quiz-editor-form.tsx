'use client';

import type { Question, Quiz } from '@/lib/models';

import { createUuid } from '@/lib/uuid';

import { useEffect, useMemo, useRef, useState } from 'react';

import {
  Add01Icon,
  Delete02Icon,
  HugeiconsIcon,
  PencilEdit01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { toast } from '@bubbles/ui/lib/sonner';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldSeparator,
} from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import { Textarea } from '@bubbles/ui/shadcn/textarea';

import QuizSelector from '@/components/quizzes/quiz-selector';
import { DeleteConfirmation } from '@/components/utility/delete-confirmation';
import { useAppStore } from '@/context/app-store';
import { useCopy } from '@/i18n/client';
import { QuizImport } from './quiz-import';

type QuizEditorFormProps = {
  quiz: Quiz | null;
  quizId: string | null;
};

/**
 * Renders quiz editing controls for quiz metadata and question management.
 * Accepts an optional existing quiz and emits store actions for create/update/delete flows.
 */
export default function QuizEditorForm({ quiz, quizId }: QuizEditorFormProps) {
  const { t } = useCopy();

  const { state, actions } = useAppStore();
  const builderCardRef = useRef<HTMLDivElement | null>(null);

  // Form state - initialized from props, reset via key pattern in parent
  const [title, setTitle] = useState(quiz?.title ?? '');
  const [description, setDescription] = useState(quiz?.description ?? '');
  const [questions, setQuestions] = useState<Question[]>(quiz?.questions ?? []);
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [quizError, setQuizError] = useState<string | null>(null);
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null
  );

  const editingQuestion = useMemo(
    () =>
      questions.find((question) => question.id === editingQuestionId) ?? null,
    [questions, editingQuestionId]
  );

  /**
   * Validates quiz metadata, saves changes, and confirms with a toast.
   */
  const handleSaveQuiz = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setQuizError(t('Quiz title is required.'));
      return;
    }
    if (!questions.length) {
      setQuizError(t('Add at least one question before saving.'));
      return;
    }

    if (quizId) {
      actions.updateQuiz(quizId, trimmed, questions, description);
      toast.success(t('Quiz updated.'));
    } else {
      actions.createQuiz(trimmed, questions, description);
      toast.success(t('Quiz created.'));
    }
    setQuizError(null);
  };

  /**
   * Adds a new question or updates the current edit and resets the inputs.
   */
  const handleAddOrUpdateQuestion = () => {
    const trimmedPrompt = prompt.trim();
    const trimmedAnswer = answer.trim();

    if (!trimmedPrompt || !trimmedAnswer) {
      setQuestionError(t('Both question and answer are required.'));
      return;
    }

    if (editingQuestionId) {
      setQuestions((prev) =>
        prev.map((question) =>
          question.id === editingQuestionId
            ? { ...question, prompt: trimmedPrompt, answer: trimmedAnswer }
            : question
        )
      );
    } else {
      const question = {
        id: createUuid(),
        prompt: trimmedPrompt,
        answer: trimmedAnswer,
      };
      setQuestions((prev) => [...prev, question]);
    }

    setPrompt('');
    setAnswer('');
    setEditingQuestionId(null);
    setQuestionError(null);
    setImportNotice(null);
    toast.success(
      editingQuestionId ? t('Question updated.') : t('Question added.')
    );
  };

  /**
   * Loads the selected question into the edit form.
   *
   * @param questionId - Identifier of the question to edit.
   */
  const handleEditQuestion = (questionId: string) => {
    const question = questions.find((item) => item.id === questionId);
    if (!question) return;
    setPrompt(question.prompt);
    setAnswer(question.answer);
    setEditingQuestionId(questionId);
    setQuestionError(null);
  };

  /**
   * Removes a question from the draft and clears the editor if needed.
   *
   * @param questionId - Identifier of the question to remove.
   */
  const handleRemoveQuestion = (questionId: string) => {
    setQuestions((prev) =>
      prev.filter((question) => question.id !== questionId)
    );
    if (editingQuestionId === questionId) {
      setEditingQuestionId(null);
      setPrompt('');
      setAnswer('');
    }
    toast.success(t('Question removed.'));
  };

  /**
   * Cancels question editing and resets the editor fields.
   */
  const handleCancelEdit = () => {
    setEditingQuestionId(null);
    setPrompt('');
    setAnswer('');
    setQuestionError(null);
  };

  return (
    <>
      <div ref={builderCardRef} className="w-full min-w-0">
        <Card className="relative h-full w-full min-w-0 overflow-hidden rounded-xl border-border/50 py-6 shadow-md lg:gap-6 xl:gap-8 xl:py-8">
          <div
            className="absolute top-0 left-0 h-full w-1 rounded-l-xl"
            style={{ backgroundColor: 'var(--chart-3)', opacity: 0.6 }}
          />
          <CardHeader className="px-6 xl:px-8">
            <CardTitle className="text-xl font-bold tracking-tight">
              {t('Quiz Builder')}
            </CardTitle>
            <CardDescription className="text-base/relaxed">
              {t(
                'Select a saved quiz, build new questions, or import JSON into the current draft.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 px-6 text-base/relaxed text-muted-foreground lg:gap-5 xl:gap-6 xl:px-8">
            <QuizSelector
              label={t('Saved quizzes')}
              value={quizId}
              onChange={actions.selectQuizForEditor}
              quizzes={state.persisted.quizIndex}
            />
            <Field>
              <FieldLabel htmlFor="quiz-title" className="text-lg/relaxed">
                {t('Quiz title')}
              </FieldLabel>
              <FieldContent>
                <Input
                  id="quiz-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="h-9 text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
                  placeholder={t('e.g. Geography Review')}
                />
                <FieldDescription className="text-base/relaxed text-muted-foreground/70">
                  {t('Titles are display-only and can be edited later.')}
                </FieldDescription>
              </FieldContent>
            </Field>
            <Field>
              <FieldLabel
                htmlFor="quiz-description"
                className="text-lg/relaxed">
                {t('Quiz description (optional)')}
              </FieldLabel>
              <FieldContent>
                <Textarea
                  id="quiz-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t('Short context for this quiz')}
                  className="text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
                />
              </FieldContent>
            </Field>
            {quizError ? <FieldError>{quizError}</FieldError> : null}
            <QuizActions quizId={quizId} handleSaveQuiz={handleSaveQuiz} />
            <FieldSeparator>{t('Questions')}</FieldSeparator>

            <Field>
              <FieldLabel className="text-lg/relaxed" htmlFor="question-prompt">
                {editingQuestion ? t('Edit question') : t('Add question')}
              </FieldLabel>
              <FieldContent>
                <Input
                  id="question-prompt"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  placeholder={t('What is the capital of France?')}
                  className="h-9 text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
                />
              </FieldContent>
            </Field>
            <Field>
              <FieldLabel className="text-lg/relaxed" htmlFor="question-answer">
                {t('Answer')}
              </FieldLabel>
              <FieldContent>
                <Textarea
                  id="question-answer"
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="Paris"
                  className="text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
                />
                <FieldDescription className="text-base/relaxed text-muted-foreground/70">
                  {t('Add prompts and answers before saving the quiz.')}
                </FieldDescription>
              </FieldContent>
            </Field>
            {questionError ? <FieldError>{questionError}</FieldError> : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                onClick={handleAddOrUpdateQuestion}
                className="h-9 text-base font-semibold sm:min-w-32">
                <HugeiconsIcon
                  icon={Add01Icon}
                  strokeWidth={2}
                  className="size-3.5"
                />
                {editingQuestion ? t('Update Question') : t('Add Question')}
              </Button>
              {editingQuestion ? (
                <Button
                  variant="secondary"
                  onClick={handleCancelEdit}
                  className="h-9 text-base font-semibold sm:min-w-32">
                  {t('Cancel Edit')}
                </Button>
              ) : null}
            </div>

            <QuizImport
              importNotice={importNotice}
              setImportNotice={setImportNotice}
              onDraft={(draft, importedQuestions) => {
                setTitle(draft.title);
                setDescription(draft.description ?? '');
                setQuestions(importedQuestions);
                setQuizError(null);
                handleCancelEdit();
              }}
            />
          </CardContent>
        </Card>
      </div>

      <QuestionList
        questions={questions}
        builderCardRef={builderCardRef}
        handleEditQuestion={handleEditQuestion}
        handleRemoveQuestion={handleRemoveQuestion}
      />
    </>
  );
}

/** Keep the question list scrollable at the editor's height and expose its edit actions. */
function QuestionList({
  builderCardRef,
  questions,
  handleEditQuestion,
  handleRemoveQuestion,
}: {
  builderCardRef: React.RefObject<HTMLDivElement | null>;
  questions: readonly Question[];
  handleEditQuestion: (id: string) => void;
  handleRemoveQuestion: (id: string) => void;
}) {
  const { t } = useCopy();

  const [builderCardHeight, setBuilderCardHeight] = useState<number | null>(
    null
  );

  /**
   * Tracks builder card height so the questions card can scroll instead of
   * growing taller than the builder panel.
   */
  useEffect(() => {
    const element = builderCardRef.current;
    if (!element) {
      return;
    }

    const measureHeight = () => {
      const nextHeight = Math.round(element.getBoundingClientRect().height);
      setBuilderCardHeight(nextHeight);
    };

    measureHeight();
    const rafId = window.requestAnimationFrame(measureHeight);

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measureHeight);
      observer.observe(element);
      return () => {
        window.cancelAnimationFrame(rafId);
        observer.disconnect();
      };
    }

    window.addEventListener('resize', measureHeight);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measureHeight);
    };
  }, [builderCardRef]);

  return (
    <Card
      className="relative flex min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-xl border-border/50 py-6 shadow-md lg:gap-6 xl:gap-8 xl:py-8"
      style={
        builderCardHeight ? { maxHeight: `${builderCardHeight}px` } : undefined
      }>
      <div
        className="absolute top-0 left-0 h-full w-1 rounded-l-xl"
        style={{ backgroundColor: 'var(--chart-3)', opacity: 0.6 }}
      />
      <CardHeader className="px-6 xl:px-8">
        <CardTitle className="text-xl font-bold tracking-tight">
          {t('Questions')}
        </CardTitle>
        <CardDescription className="text-base/relaxed">
          {questions.length
            ? t(
                questions.length === 1 ? '{0} question' : '{0} questions',
                questions.length
              )
            : t('Add questions to build your quiz.')}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col px-6 text-base/relaxed text-muted-foreground xl:px-8">
        {questions.length ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 shadow-inner">
            <div className="flex flex-col gap-2">
              {questions.map((question) => (
                <div
                  key={question.id}
                  className="rounded-lg border border-border/60 bg-background/40 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 flex-1 text-base/relaxed font-medium text-foreground">
                      {question.prompt}
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="min-h-[44px] min-w-[44px]"
                        onClick={() => handleEditQuestion(question.id)}>
                        <HugeiconsIcon
                          icon={PencilEdit01Icon}
                          strokeWidth={2}
                          className="size-4"
                        />
                        <span className="sr-only">{t('Edit')}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="min-h-[44px] min-w-[44px]"
                        onClick={() => handleRemoveQuestion(question.id)}>
                        <HugeiconsIcon
                          icon={Delete02Icon}
                          strokeWidth={2}
                          className="size-4 text-destructive"
                        />
                        <span className="sr-only">{t('Remove')}</span>
                      </Button>
                    </div>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm/relaxed text-muted-foreground">
                    {question.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-base text-muted-foreground">
            {t('No questions yet. Add your first question to get started.')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/** Keep quiz selection and deletion actions separate from the question draft. */
function QuizActions({
  quizId,
  handleSaveQuiz,
}: {
  quizId: string | null;
  handleSaveQuiz: () => void;
}) {
  const { t } = useCopy();

  const { actions } = useAppStore();
  /**
   * Clears the active quiz selection to start a new quiz.
   */
  const handleNewQuiz = () => {
    actions.selectQuizForEditor(null);
  };

  /**
   * Deletes the current quiz and confirms the action with a toast.
   */
  const handleDeleteQuiz = () => {
    if (!quizId) return;
    actions.deleteQuiz(quizId);
    toast.success(t('Quiz deleted.'));
  };

  return (
    <>
      {' '}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          onClick={handleSaveQuiz}
          className="h-9 text-base font-semibold sm:min-w-32">
          {t('Save Quiz')}
        </Button>
        <Button
          variant="secondary"
          onClick={handleNewQuiz}
          className="h-9 text-base font-semibold sm:min-w-32">
          {t('New Quiz')}
        </Button>
      </div>
      {quizId ? (
        <DeleteConfirmation
          trigger={
            <Button
              variant="destructive"
              className="h-9 w-full text-base font-semibold active:font-normal md:w-6/12 lg:w-8/12 xl:w-6/12 2xl:w-5/12">
              {t('Delete Quiz')}
            </Button>
          }
          title={t('Delete this quiz?')}
          description={t(
            'This will remove the quiz and its questions from local storage.'
          )}
          onConfirm={handleDeleteQuiz}
        />
      ) : null}
    </>
  );
}
