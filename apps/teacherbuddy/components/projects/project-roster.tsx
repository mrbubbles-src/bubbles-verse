'use client';

import type { ProjectList, Student } from '@/lib/models';

import { formatStudentName } from '@/lib/students';

import { useId, useMemo, useState } from 'react';

import Link from 'next/link';

import { useIsMobile } from '@bubbles/ui/hooks/use-mobile';
import { HugeiconsIcon, UserGroupIcon } from '@bubbles/ui/lib/hugeicons';
import { Badge } from '@bubbles/ui/shadcn/badge';
import { Button, buttonVariants } from '@bubbles/ui/shadcn/button';
import { Checkbox } from '@bubbles/ui/shadcn/checkbox';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldSeparator,
} from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@bubbles/ui/shadcn/sheet';
import { Textarea } from '@bubbles/ui/shadcn/textarea';

import { useAppStore } from '@/context/app-store';
import { useCopy } from '@/i18n/client';

type RosterAction =
  | {
      mode: 'create';
      onToggle: (id: string) => void;
      onSelectAll: () => void;
      onClear: () => void;
    }
  | { mode: 'edit'; onAdd: (id: string) => void };

type RosterProps = RosterAction & {
  visible: Student[];
  selected: ReadonlySet<string>;
  includeAbsent: boolean;
  onIncludeAbsent: (include: boolean) => void;
};

/** Provide the active class in name order for selection, display and grouping. */
export function useProjectStudents() {
  const {
    state: {
      persisted: { activeClassId, students },
    },
  } = useAppStore();
  return useMemo(
    () =>
      students
        .filter((student) => student.classId === activeClassId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [activeClassId, students]
  );
}

/** Choose class members from one roster in the desktop panel or mobile sheet. */
export function ProjectRoster(props: RosterProps) {
  const { t, href } = useCopy();

  const { visible, selected, includeAbsent, onIncludeAbsent } = props;
  const isMobile = useIsMobile();
  const checkboxId = useId();
  const [open, setOpen] = useState(false);
  const candidates =
    props.mode === 'edit'
      ? visible.filter((s) => !selected.has(s.id))
      : visible;
  const count = selected.size;
  const summary = t(
    '{0} selected.',
    t(count === 1 ? '{0} student' : '{0} students', count)
  );
  const title =
    props.mode === 'create' ? t('Select Students') : t('Add Students');

  const content = (
    <>
      {props.mode === 'create' ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={props.onSelectAll}
            disabled={!visible.length}>
            {t('Select all')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={props.onClear}
            disabled={!count}>
            {t('Clear')}
          </Button>
          <Link
            href={href('/students')}
            className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            {t('Add students')}
          </Link>
        </div>
      ) : null}
      {!isMobile && <FieldSeparator>{t('Student roster')}</FieldSeparator>}
      <div className="flex items-center gap-2">
        <Checkbox
          id={checkboxId}
          checked={includeAbsent}
          onCheckedChange={onIncludeAbsent}
          className="touch-hitbox cursor-pointer border-accent/25"
        />
        <label
          htmlFor={checkboxId}
          className="text-base/relaxed text-muted-foreground">
          {t('Include absent students')}
        </label>
      </div>
      <div className="flex flex-col gap-2 md:max-h-64 md:overflow-y-auto md:pr-2">
        {candidates.length ? (
          candidates.map((student) => {
            const name = formatStudentName(student.name);
            const label = (
              <>
                <span className="font-medium">{name}</span>
                {student.status === 'excluded' && (
                  <Badge variant="outline" className="text-xs">
                    {t('Absent')}
                  </Badge>
                )}
              </>
            );
            const row =
              'flex min-h-12 items-center gap-2 rounded-md border border-border/60 px-3 py-3 text-base/relaxed md:min-h-0 md:py-2';
            if (props.mode === 'edit') {
              return (
                <div key={student.id} className={row}>
                  {label}
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="ml-auto min-h-11 md:min-h-0"
                    aria-label={t('Add {0}', name)}
                    onClick={() => props.onAdd(student.id)}>
                    {t('Add')}
                  </Button>
                </div>
              );
            }
            return (
              <label key={student.id} className={row}>
                <Checkbox
                  checked={selected.has(student.id)}
                  onCheckedChange={() => props.onToggle(student.id)}
                  className="touch-hitbox cursor-pointer border-accent/25"
                />
                {label}
              </label>
            );
          })
        ) : (
          <p className="text-base/relaxed text-muted-foreground">
            {props.mode === 'edit'
              ? t('Everyone is already included in this list.')
              : t('Add students to your roster to build project lists.')}
          </p>
        )}
      </div>
    </>
  );

  if (!isMobile)
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border/70 p-4">
        <div className="flex flex-col gap-1">
          <p className="text-lg/relaxed font-semibold">
            {t('Selected students')}
          </p>
          <p className="text-base/relaxed text-muted-foreground">{summary}</p>
        </div>
        {content}
      </div>
    );

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="h-11 text-base font-semibold"
        onClick={() => setOpen(true)}>
        <HugeiconsIcon
          icon={UserGroupIcon}
          strokeWidth={2}
          className="size-4"
        />
        {title} (
        {props.mode === 'create'
          ? count
          : t('{0} available', candidates.length)}
        )
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh]">
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            <SheetDescription>
              {props.mode === 'create'
                ? summary
                : t('{0} available to add.', candidates.length)}
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-3 overflow-y-auto px-6 pb-6">
            {content}
            <Button
              type="button"
              className="mt-2 h-11 text-base font-semibold"
              onClick={() => setOpen(false)}>
              {props.mode === 'create'
                ? t('Done ({0} selected)', count)
                : t('Done')}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

type Details = Pick<ProjectList, 'name' | 'projectType' | 'description'>;

/** Use unique label associations when creation and editing are both available. */
export function ProjectDetails({
  value,
  onChange,
  editing = false,
}: {
  value: Details;
  onChange: (value: Details) => void;
  editing?: boolean;
}) {
  const { t } = useCopy();

  const prefix = useId();
  const labelClass = editing ? 'text-base/relaxed' : 'text-lg/relaxed';
  const { name, projectType, description } = value;
  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${prefix}-name`} className={labelClass}>
          {t('Project name')}
        </FieldLabel>
        <FieldContent>
          <Input
            id={`${prefix}-name`}
            value={name}
            onChange={(event) => {
              onChange({ ...value, name: event.target.value });
            }}
            placeholder={t('e.g. Ecosystem Posters')}
            className="h-9 text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
          />
        </FieldContent>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${prefix}-type`} className={labelClass}>
          {t('Project type')}
        </FieldLabel>
        <FieldContent>
          <Input
            id={`${prefix}-type`}
            value={projectType}
            onChange={(event) => {
              onChange({ ...value, projectType: event.target.value });
            }}
            placeholder={t('e.g. Presentation, Lab, Research')}
            className="h-9 text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
          />
          {!editing && (
            <FieldDescription className="text-base/relaxed text-muted-foreground/70">
              {t('Use a type to organize lists by assignment style.')}
            </FieldDescription>
          )}
        </FieldContent>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${prefix}-description`} className={labelClass}>
          {t('Description')}
        </FieldLabel>
        <FieldContent>
          <Textarea
            id={`${prefix}-description`}
            value={description}
            onChange={(event) => {
              onChange({ ...value, description: event.target.value });
            }}
            placeholder={t('Optional notes about the project or grouping.')}
            className="text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
          />
        </FieldContent>
      </Field>
    </>
  );
}
