'use client';

import type { QuizIndexEntry } from '@/lib/models';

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
}: {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  quizzes: QuizIndexEntry[];
  placeholder?: string;
}) {
  const { t } = useCopy();

  const hasQuizzes = quizzes.length > 0;
  const selectedQuiz = value
    ? (quizzes.find((quiz) => quiz.id === value) ?? null)
    : null;

  return (
    <Field>
      <FieldLabel className="text-lg/relaxed">{label}</FieldLabel>
      <FieldContent>
        <Select
          value={value ?? ''}
          onValueChange={(next) => onChange(next || null)}
          disabled={!hasQuizzes}>
          <SelectTrigger className="h-9 w-full text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70">
            <SelectValue placeholder={placeholder ?? t('Select a quiz')}>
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
