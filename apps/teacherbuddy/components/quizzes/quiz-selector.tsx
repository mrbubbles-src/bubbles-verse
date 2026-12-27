'use client';

import type { QuizIndexEntry } from '@/lib/models';

import { useId } from 'react';

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from '@bubbles/ui/shadcn/field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import { useCopy } from '@/i18n/client';

/**
 * Renders a reusable quiz picker field for editor and play workflows.
 * Provide quiz index entries, current selection, and an `onChange` handler.
 */
export default function QuizSelector({
  label,
  value,
  onChange,
  quizzes,
  placeholder,
  compact,
}: {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  quizzes: QuizIndexEntry[];
  placeholder?: string;
  compact?: boolean;
}) {
  const { t } = useCopy();
  const id = useId();

  const hasQuizzes = quizzes.length > 0;
  const selectedQuiz = value
    ? (quizzes.find((quiz) => quiz.id === value) ?? null)
    : null;

  return (
    <Field className="min-w-0">
      <FieldLabel
        htmlFor={id}
        className={compact ? undefined : 'text-lg/relaxed'}>
        {label}
      </FieldLabel>
      <FieldContent>
        <Select
          value={value ?? ''}
          onValueChange={(next) => onChange(next || null)}
          disabled={!hasQuizzes}>
          <SelectTrigger
            id={id}
            className="h-9 w-full min-w-0 text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70">
            <SelectValue
              className="min-w-0 truncate"
              placeholder={placeholder ?? t('Select a quiz')}>
              {selectedQuiz ? selectedQuiz.title || t('Untitled quiz') : null}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {quizzes.map((quiz) => (
                <SelectItem
                  key={quiz.id}
                  value={quiz.id}
                  className="text-base/relaxed">
                  {quiz.title || t('Untitled quiz')}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {!hasQuizzes ? (
          <FieldDescription>
            {t('Save a quiz to make it available here.')}
          </FieldDescription>
        ) : null}
      </FieldContent>
    </Field>
  );
}
