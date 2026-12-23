'use client';

import type { Classroom, Student } from '@/lib/models';

import {
  parseClassImportJson,
  parseClassImportText,
  parseClassNamesFromText,
} from '@/lib/classes';
import { readSelection } from '@/lib/file-import';
import { normalizeStudentName, studentNameKey } from '@/lib/students';

import { useMemo, useState } from 'react';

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

import ClassSelector from '@/components/classes/class-selector';
import { DeleteConfirmation } from '@/components/utility/delete-confirmation';
import { useAppStore } from '@/context/app-store';
import { useCopy } from '@/i18n/client';

/** Event type for form submit; avoids deprecated React.FormEvent. */
type FormSubmitEvent = Parameters<
  NonNullable<React.ComponentProps<'form'>['onSubmit']>
>[0];
/** Event type for input change; avoids deprecated React.ChangeEvent. */
type InputChangeEvent = Parameters<
  NonNullable<React.ComponentProps<'input'>['onChange']>
>[0];

/** Selection, count and destructive actions belong to the same active class. */
function ActiveClassField({
  activeClass,
  studentCount,
}: {
  activeClass: Classroom | null;
  studentCount: number;
}) {
  const { t } = useCopy();

  const { state, actions } = useAppStore();
  /**
   * Deletes a class and all students assigned to it.
   */
  const handleDeleteClass = (classId: string, className: string) => {
    actions.deleteClass(classId);
    toast.success(t('Deleted class {0}.', className));
  };

  /**
   * Deletes every class and all class-scoped student/group/project data.
   */
  const handleDeleteAllClasses = () => {
    actions.clearClasses();
    toast.success(t('Deleted all classes.'));
  };

  return (
    <Field>
      <FieldLabel className="text-lg/relaxed">{t('Active class')}</FieldLabel>
      <FieldContent className="gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <ClassSelector compact />
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <DeleteConfirmation
              trigger={
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={!activeClass}>
                  {t('Delete Class')}
                </Button>
              }
              title={t('Delete {0}?', activeClass?.name ?? t('this class'))}
              description={t(
                'This removes the class and all students, breakout groups, and project lists tied to it.'
              )}
              confirmLabel={t('Delete Class')}
              onConfirm={() => {
                if (activeClass)
                  handleDeleteClass(activeClass.id, activeClass.name);
              }}
            />
            <DeleteConfirmation
              trigger={
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={!state.persisted.classes.length}>
                  {t('Delete All Classes')}
                </Button>
              }
              title={t('Delete every class?')}
              description={t(
                'This clears all classes and their students, breakout groups, and project lists.'
              )}
              confirmLabel={t('Delete All Classes')}
              onConfirm={handleDeleteAllClasses}
            />
          </div>
        </div>
        {activeClass ? (
          <p className="text-base/relaxed text-muted-foreground">
            {activeClass.name} ·{' '}
            {t(
              studentCount === 1 ? '{0} student' : '{0} students',
              studentCount
            )}
          </p>
        ) : (
          <p className="text-base/relaxed text-muted-foreground">
            {t('No class selected yet. Add a class below.')}
          </p>
        )}
      </FieldContent>
    </Field>
  );
}

/**
 * Builds a concise import summary including skipped records when present.
 */
const buildClassImportSummary = (
  t: ReturnType<typeof useCopy>['t'],
  classCount: number,
  studentCount: number,
  skippedClasses: number,
  skippedStudents: number
) => {
  const summary = t(
    'Imported {0} and {1}.',
    t(classCount === 1 ? '{0} class' : '{0} classes', classCount),
    t(studentCount === 1 ? '{0} student' : '{0} students', studentCount)
  );
  const skippedBits = [
    skippedClasses
      ? t(
          skippedClasses === 1
            ? '{0} invalid class line skipped'
            : '{0} invalid class lines skipped',
          skippedClasses
        )
      : null,
    skippedStudents
      ? t(
          skippedStudents === 1
            ? '{0} invalid or duplicate student skipped'
            : '{0} invalid or duplicate students skipped',
          skippedStudents
        )
      : null,
  ].filter((entry): entry is string => entry !== null);

  if (!skippedBits.length) {
    return summary;
  }
  return `${summary} ${skippedBits.join('. ')}.`;
};

/** Create classes manually or import complete class rosters, with independent validation feedback. */
function ClassFields() {
  const { t, label } = useCopy();

  const { state, actions } = useAppStore();
  const [classNameInput, setClassNameInput] = useState('');
  const [classError, setClassError] = useState<string | null>(null);
  const [classImportError, setClassImportError] = useState<string | null>(null);
  const [classImportNotice, setClassImportNotice] = useState<string | null>(
    null
  );

  /**
   * Adds normalized class names while preventing duplicate class titles.
   * Accepts comma/newline-delimited text and returns the number of classes created.
   */
  const addClassNames = (raw: string) => {
    const existing = new Set(
      state.persisted.classes.map((entry) =>
        entry.name.trim().toLocaleLowerCase()
      )
    );

    const names = parseClassNamesFromText(raw);
    const uniqueNames: string[] = [];

    for (const name of names) {
      const key = name.toLocaleLowerCase();
      if (existing.has(key)) continue;
      existing.add(key);
      uniqueNames.push(name);
    }

    for (const name of uniqueNames) {
      actions.addClass(name);
    }

    return uniqueNames.length;
  };

  /**
   * Handles manual class creation from input text.
   */
  const handleClassSubmit = (event: FormSubmitEvent) => {
    event.preventDefault();
    const added = addClassNames(classNameInput);
    if (!added) {
      setClassError(t('Enter at least one new class name.'));
      toast.error(t('Enter at least one new class name.'));
      return;
    }

    setClassNameInput('');
    setClassError(null);
    setClassImportError(null);
    setClassImportNotice(
      t('Added {0}.', t(added === 1 ? '{0} class' : '{0} classes', added))
    );
    toast.success(
      t('Added {0}.', t(added === 1 ? '{0} class' : '{0} classes', added))
    );
  };

  /**
   * Imports class data from .txt or .json files.
   */
  const handleClassFileImport = async (event: InputChangeEvent) => {
    try {
      const selection = await readSelection(event.currentTarget);
      if (!selection) return;
      const { text, file } = selection;
      const isJsonFile =
        file.name.toLocaleLowerCase().endsWith('.json') ||
        file.type.toLocaleLowerCase().includes('json');

      const parsed = isJsonFile
        ? parseClassImportJson(text)
        : parseClassImportText(text);
      if (!parsed.ok) {
        setClassImportError(label(parsed.error));
        setClassImportNotice(null);
        toast.error(label(parsed.error));
        return;
      }

      actions.importClassRecords(parsed.classes);
      const studentCount = parsed.classes.reduce(
        (count, classRecord) => count + classRecord.students.length,
        0
      );
      const summary = buildClassImportSummary(
        t,
        parsed.classes.length,
        studentCount,
        parsed.skippedClasses,
        parsed.skippedStudents
      );
      setClassImportError(null);
      setClassImportNotice(
        t(
          '{0} Matching class names overwrite that class roster with imported students.',
          summary
        )
      );
      toast.success(summary);
    } catch {
      const message = t('Could not read the class file. Please try again.');
      setClassImportError(message);
      setClassImportNotice(null);
      toast.error(message);
    }
  };

  return (
    <>
      {' '}
      <form onSubmit={handleClassSubmit}>
        <Field>
          <FieldLabel htmlFor="class-name" className="text-lg/relaxed">
            {t('Add class')}
          </FieldLabel>
          <FieldContent className="gap-2">
            <div className="flex flex-col gap-4 md:flex-row">
              <Input
                id="class-name"
                value={classNameInput}
                onChange={(event) => {
                  setClassNameInput(event.target.value);
                  if (classError) setClassError(null);
                }}
                placeholder={t('e.g. Math 101, Science 2B')}
                className="h-9 text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
              />
              <Button type="submit" className="h-9 text-base font-semibold">
                {t('Add Class')}
              </Button>
            </div>
            <FieldDescription className="text-base/relaxed text-muted-foreground/70">
              {t('Separate multiple class names with commas.')}
            </FieldDescription>
            {classError ? <FieldError>{classError}</FieldError> : null}
          </FieldContent>
        </Field>
      </form>
      <FieldSeparator>{t('Import classes')}</FieldSeparator>
      <Field>
        <FieldLabel htmlFor="class-import" className="text-lg/relaxed">
          {t('Import full classes (.txt or .json)')}
        </FieldLabel>
        <FieldContent className="gap-2">
          <Input
            id="class-import"
            type="file"
            accept=".txt,.json,text/plain,application/json"
            onChange={handleClassFileImport}
            className="h-10 max-w-full text-base/relaxed file:my-1 file:mr-5 file:cursor-pointer file:rounded-md file:border-accent/50 file:bg-accent/10 file:px-5 file:text-base/relaxed file:text-muted-foreground/70"
          />
          <FieldDescription className="text-base/relaxed text-muted-foreground/70">
            {t(
              'This import includes everything for each class: class name + student roster.'
            )}
          </FieldDescription>
          <FieldDescription className="text-base/relaxed text-muted-foreground/70">
            {t(
              'If a class name already exists, its roster is replaced by the imported students.'
            )}
          </FieldDescription>
          <FieldDescription className="text-base/relaxed text-muted-foreground/70">
            {t(
              '`.txt` format: one class per line, using `Class Name: Student One, Student Two`.'
            )}
          </FieldDescription>
          <pre className="rounded-md border border-border/60 bg-muted/20 p-3 text-xs whitespace-pre-wrap text-muted-foreground">
            {`${t('Math 101')}: Alex Johnson, Sam Lee, Priya Patel
${t('Science 2B')}: Omar Khan, Lina Cho
${t('History')}: Noah Rivera, Ava Johnson`}
          </pre>
          <FieldDescription className="text-base/relaxed text-muted-foreground/70">
            {t(
              '`.json` format supports one class object or an array of class objects.'
            )}
          </FieldDescription>
          <pre className="rounded-md border border-border/60 bg-muted/20 p-3 text-xs whitespace-pre-wrap text-muted-foreground">
            {`{
  "classId": "optional-class-id",
  "className": "${t('Math 101')}",
  "students": [
    "Alex Johnson",
    { "name": "Sam Lee", "id": "optional-student-id" }
  ]
}`}
          </pre>
          <FieldDescription className="text-base/relaxed text-muted-foreground/70">
            {t('For multiple classes, wrap class objects in an array.')}
          </FieldDescription>
          {classImportError ? (
            <FieldError>{classImportError}</FieldError>
          ) : null}
          {classImportNotice ? (
            <p className="text-base/relaxed text-muted-foreground">
              {classImportNotice}
            </p>
          ) : null}
        </FieldContent>
      </Field>
    </>
  );
}

/** Scope student text and file imports to the selected roster, including pending reads. */
function StudentFields({
  activeClass,
  studentsInActiveClass,
}: {
  activeClass: Classroom | null;
  studentsInActiveClass: readonly Student[];
}) {
  const { t } = useCopy();

  const { actions } = useAppStore();
  const activeClassId = activeClass?.id;
  const [studentNameInput, setStudentNameInput] = useState('');
  const [studentError, setStudentError] = useState<string | null>(null);
  const [studentImportError, setStudentImportError] = useState<string | null>(
    null
  );
  const [studentImportNotice, setStudentImportNotice] = useState<string | null>(
    null
  );

  /**
   * Adds normalized student names into the currently selected class.
   * Returns how many new students were created.
   */
  const addStudentsToActiveClass = (raw: string) => {
    if (!activeClassId) {
      setStudentError(t('Create and select a class first.'));
      return 0;
    }

    const existingKeys = new Set(
      studentsInActiveClass.map((student) => studentNameKey(student.name))
    );
    const names = raw
      .split(',')
      .map((entry) => normalizeStudentName(entry))
      .filter(Boolean);

    const uniqueNames: string[] = [];
    for (const entry of names) {
      const key = studentNameKey(entry);
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      uniqueNames.push(entry);
    }

    for (const entry of uniqueNames) {
      actions.addStudent(entry);
    }

    return uniqueNames.length;
  };

  /**
   * Handles manual student entry submission for the selected class.
   */
  const handleStudentSubmit = (event: FormSubmitEvent) => {
    event.preventDefault();
    const addedCount = addStudentsToActiveClass(studentNameInput);
    if (!addedCount) {
      toast.error(t('Enter at least one new student name.'));
      setStudentError(t('Enter at least one new student name.'));
      return;
    }

    setStudentNameInput('');
    setStudentError(null);
    setStudentImportNotice(null);
    toast.success(
      t(
        'Added {0}.',
        t(addedCount === 1 ? '{0} student' : '{0} students', addedCount)
      )
    );
  };

  /**
   * Imports students from text into the selected class.
   */
  const handleStudentFileImport = async (event: InputChangeEvent) => {
    try {
      const selection = await readSelection(event.currentTarget);
      if (!selection) return;
      const { text } = selection;
      const addedCount = addStudentsToActiveClass(text);
      if (!addedCount) {
        const message = t('No new students were found in that file.');
        setStudentImportError(message);
        setStudentImportNotice(null);
        toast.error(message);
      } else {
        setStudentImportError(null);
        setStudentImportNotice(
          t(
            'Imported {0} into {1}.',
            t(addedCount === 1 ? '{0} student' : '{0} students', addedCount),
            activeClass?.name ?? t('the selected class')
          )
        );
        toast.success(
          t(
            'Imported {0}.',
            t(addedCount === 1 ? '{0} student' : '{0} students', addedCount)
          )
        );
      }
    } catch {
      const message = t('Could not read the student file. Please try again.');
      setStudentImportError(message);
      setStudentImportNotice(null);
      toast.error(message);
    }
  };

  return (
    <>
      {' '}
      <form onSubmit={handleStudentSubmit}>
        <Field className="flex-1">
          <FieldLabel htmlFor="student-name" className="text-lg/relaxed">
            {t('Student name')}
          </FieldLabel>
          <FieldContent className="gap-2">
            <div className="flex flex-col gap-4 md:flex-row">
              <Input
                id="student-name"
                value={studentNameInput}
                onChange={(event) => {
                  setStudentNameInput(event.target.value);
                  if (studentError) setStudentError(null);
                }}
                placeholder={t('e.g. Alex Johnson, Sam Lee, Priya Patel')}
                aria-label={t('Student name')}
                disabled={!activeClassId}
                className="h-9 text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
              />
              <Button
                type="submit"
                disabled={!activeClassId}
                className="h-9 text-base font-semibold">
                {t('Add Student')}
              </Button>
            </div>
            <FieldDescription className="text-base/relaxed text-muted-foreground/70">
              {t('Students are added to the selected class.')}
            </FieldDescription>
            {studentError ? <FieldError>{studentError}</FieldError> : null}
          </FieldContent>
        </Field>
      </form>
      <Field>
        <FieldLabel htmlFor="student-import" className="text-lg/relaxed">
          {t('Import students from .txt')}
        </FieldLabel>
        <FieldContent className="gap-2">
          <Input
            id="student-import"
            type="file"
            accept=".txt,text/plain"
            onChange={handleStudentFileImport}
            disabled={!activeClassId}
            className="h-10 max-w-full text-base/relaxed file:my-1 file:mr-5 file:cursor-pointer file:rounded-md file:border-accent/50 file:bg-accent/10 file:px-5 file:text-base/relaxed file:text-muted-foreground/70"
          />
          <FieldDescription className="text-base/relaxed text-muted-foreground/70">
            {t(
              'This import adds students only to the currently selected class.'
            )}
          </FieldDescription>
          <FieldDescription className="text-base/relaxed text-muted-foreground/70">
            {t(
              '`.txt` format: comma-separated student names for the selected class.'
            )}
          </FieldDescription>
          <pre className="rounded-md border border-border/60 bg-muted/20 p-3 text-xs whitespace-pre-wrap text-muted-foreground">
            {`Alex Johnson, Sam Lee, Priya Patel`}
          </pre>
          {studentImportError ? (
            <FieldError>{studentImportError}</FieldError>
          ) : null}
          {studentImportNotice ? (
            <p className="text-base/relaxed text-muted-foreground">
              {studentImportNotice}
            </p>
          ) : null}
        </FieldContent>
      </Field>
    </>
  );
}

/**
 * Add/import classes and students form. Shows server-rendered skeleton until hydrated.
 * Class imports support text and JSON, while student imports target the selected class.
 */
export default function StudentForm({
  skeleton,
}: {
  skeleton: React.ReactNode;
}) {
  const { t } = useCopy();

  const { state } = useAppStore();

  const activeClassId = state.persisted.activeClassId;
  const activeClass =
    state.persisted.classes.find((entry) => entry.id === activeClassId) ?? null;

  const studentsInActiveClass = useMemo(
    () =>
      state.persisted.students.filter(
        (student) => student.classId === activeClassId
      ),
    [activeClassId, state.persisted.students]
  );

  if (!state.ui.isHydrated) {
    return <>{skeleton}</>;
  }

  return (
    <Card
      data-students-form-card
      className="relative overflow-hidden rounded-xl border-border/50 py-6 shadow-md lg:gap-6 xl:gap-8 xl:py-8">
      <div
        className="absolute top-0 left-0 h-full w-1 rounded-l-xl"
        style={{ backgroundColor: 'var(--chart-1)', opacity: 0.6 }}
      />
      <CardHeader className="px-6 xl:px-8">
        <CardTitle className="text-xl font-bold tracking-tight">
          {t('Classes and Students')}
        </CardTitle>
        <CardDescription className="text-base/relaxed">
          {t(
            'Create classes first, then add or import students into the selected class.'
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 px-6 text-base/relaxed xl:gap-6 xl:px-8">
        <ActiveClassField
          activeClass={activeClass}
          studentCount={studentsInActiveClass.length}
        />
        <ClassFields />
        <FieldSeparator>{t('Students')}</FieldSeparator>
        <StudentFields
          key={activeClassId}
          activeClass={activeClass}
          studentsInActiveClass={studentsInActiveClass}
        />
      </CardContent>
    </Card>
  );
}
