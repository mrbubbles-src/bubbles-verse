'use client';

import { useId, useMemo } from 'react';

import Link from 'next/link';

import { Field, FieldContent, FieldLabel } from '@bubbles/ui/shadcn/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import { useAppStore } from '@/context/app-store';
import { useCopy } from '@/i18n/client';

/**
 * Renders a class selector bound to the shared active class in app state.
 * Use on student-dependent pages so all tools scope to the selected class.
 */
export default function ClassSelector({
  label: customLabel,
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  const { t, href } = useCopy();
  const id = useId();
  const label = customLabel ?? t('Class');

  const { state, actions } = useAppStore();

  const classes = useMemo(
    () =>
      [...state.persisted.classes].sort((a, b) => a.name.localeCompare(b.name)),
    [state.persisted.classes]
  );
  const selectedClass =
    classes.find((entry) => entry.id === state.persisted.activeClassId) ??
    classes[0] ??
    null;

  if (!state.ui.isHydrated) {
    return null;
  }

  if (!classes.length) {
    return (
      <div className="text-sm text-muted-foreground">
        {t('No classes yet. Add one on')}{' '}
        <Link
          href={href('/students')}
          className="text-primary hover:text-primary/80">
          {t('Students')}
        </Link>
        .
      </div>
    );
  }

  return (
    <Field
      className={
        compact ? 'min-w-0 flex-1 sm:max-w-56' : 'min-w-0 sm:max-w-72'
      }>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <FieldContent>
        <Select
          value={selectedClass?.id ?? ''}
          onValueChange={(value) => actions.selectActiveClass(value)}>
          <SelectTrigger
            id={id}
            aria-label={label}
            className="h-9 w-full min-w-0 text-base/relaxed">
            <SelectValue
              className="min-w-0 truncate"
              placeholder={t('Select class')}>
              {selectedClass?.name ?? t('Select class')}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {classes.map((entry) => (
              <SelectItem
                key={entry.id}
                value={entry.id}
                className="text-base/relaxed">
                {entry.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FieldContent>
    </Field>
  );
}
