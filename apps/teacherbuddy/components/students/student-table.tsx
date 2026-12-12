'use client';

import type { Student } from '@/lib/models';

import { localRecordDate } from '@/lib/local-date';
import {
  formatStudentName,
  normalizeStudentName,
  studentNameKey,
} from '@/lib/students';

import { useEffect, useMemo, useState } from 'react';

import {
  Delete02Icon,
  HugeiconsIcon,
  PencilEdit01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { toast } from '@bubbles/ui/lib/sonner';
import { cn } from '@bubbles/ui/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@bubbles/ui/shadcn/alert-dialog';
import { Badge } from '@bubbles/ui/shadcn/badge';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';
import { Checkbox } from '@bubbles/ui/shadcn/checkbox';
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import { DeleteConfirmation } from '@/components/utility/delete-confirmation';
import { useAppStore } from '@/context/app-store';

/**
 * Student roster cards for the selected class. Shows server-rendered skeleton until hydrated.
 */
export default function StudentTable({
  skeleton,
}: {
  skeleton: React.ReactNode;
}) {
  const { state, actions } = useAppStore();
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const linkedCardHeight = useRosterHeight(state.ui.isHydrated);
  const activeClassId = state.persisted.activeClassId;
  const activeClass =
    state.persisted.classes.find((entry) => entry.id === activeClassId) ?? null;

  const students = useMemo(
    () =>
      [...state.persisted.students]
        .filter((student) => student.classId === activeClassId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [activeClassId, state.persisted.students],
  );

  const activeCount = students.filter(
    (student) => student.status === 'active',
  ).length;

  const editingStudent = students.find(
    (student) => student.id === editingStudentId,
  );
  /**
   * Clears all students from the selected class.
   */
  const handleClearStudents = () => {
    actions.clearStudents();
    toast.success('Selected class roster deleted.');
  };

  if (!state.ui.isHydrated) {
    return <>{skeleton}</>;
  }

  return (
    <Card
      data-students-list-card
      style={linkedCardHeight ? { height: `${linkedCardHeight}px` } : undefined}
      className="relative overflow-hidden rounded-xl border-border/50 py-6 shadow-md lg:min-h-0 lg:gap-6 xl:gap-8 xl:py-8">
      <div
        className="absolute top-0 left-0 h-full w-1 rounded-l-xl"
        style={{ backgroundColor: 'var(--chart-1)', opacity: 0.6 }}
      />
      <CardHeader className="px-6 xl:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-xl font-bold tracking-tight">
              Student List
            </CardTitle>
            <CardDescription className="text-base/relaxed">
              {!activeClass
                ? 'Select or create a class to view its roster.'
                : students.length
                  ? `${activeClass.name}: ${activeCount} active · ${students.length - activeCount} excluded`
                  : `${activeClass.name}: no students yet.`}
            </CardDescription>
          </div>
          {students.length ? (
            <DeleteConfirmation
              trigger={
                <Button variant="destructive" size="sm">
                  Delete All
                </Button>
              }
              title="Delete all students in this class?"
              description={`This permanently removes every student from ${activeClass?.name ?? 'the selected class'}.`}
              confirmLabel="Delete All"
              onConfirm={handleClearStudents}
            />
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 px-6 text-base/relaxed lg:min-h-0 xl:gap-6 xl:px-8">
        {students.length ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-md border border-border/50 bg-background/20 p-2 pr-1 shadow-[inset_0_2px_10px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_2px_10px_rgba(0,0,0,0.35)]">
            <div className="grid gap-3">
              {students.map((student) => (
                <StudentRow
                  key={student.id}
                  student={student}
                  handleOpenEdit={setEditingStudentId}
                />
              ))}
            </div>
          </div>
        ) : (
          <p className="text-base text-muted-foreground">
            {activeClass
              ? 'Add students to start building this class roster.'
              : 'Create a class to start.'}
          </p>
        )}
      </CardContent>
      {editingStudent && (
        <EditStudent
          key={editingStudent.id}
          student={editingStudent}
          handleCloseEdit={() => setEditingStudentId(null)}
        />
      )}
    </Card>
  );
}

/** Validate a single edit against the target class before updating the active roster. */
function EditStudent({
  student,
  handleCloseEdit,
}: {
  student: Student;
  handleCloseEdit: () => void;
}) {
  const { state, actions } = useAppStore();
  const studentId = student.id;
  const [name, setEditName] = useState<string>();
  const [classId, setEditClassId] = useState<string | null>();
  const [editError, setEditError] = useState<string | null>(null);
  const editName = name ?? student.name;
  const editClassId = classId ?? student.classId;
  const selectedEditClass = state.persisted.classes.find(
    (entry) => entry.id === editClassId,
  );
  /**
   * Validates the edited student fields and persists updates.
   */
  const handleSaveEdit = () => {
    const normalized = normalizeStudentName(editName);
    const targetClassId = editClassId;

    if (!normalized || !targetClassId) {
      setEditError('Enter a student name and class to continue.');
      return;
    }

    const nextKey = studentNameKey(normalized);
    const hasDuplicate = state.persisted.students.some(
      (student) =>
        student.id !== studentId &&
        student.classId === targetClassId &&
        studentNameKey(student.name) === nextKey,
    );
    if (hasDuplicate) {
      setEditError('That student already exists in this class.');
      return;
    }

    actions.updateStudent(studentId, normalized, targetClassId);
    toast.success('Student updated.');
    handleCloseEdit();
  };

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) handleCloseEdit();
      }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Edit student</AlertDialogTitle>
          <AlertDialogDescription>
            Update the student name or move them to another class.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Field>
          <FieldLabel htmlFor="edit-student-name">Student name</FieldLabel>
          <FieldContent>
            <Input
              id="edit-student-name"
              value={editName}
              onChange={(event) => {
                setEditName(event.target.value);
                if (editError) setEditError(null);
              }}
              placeholder="e.g. Alex Johnson"
            />
          </FieldContent>
        </Field>
        <Field>
          <FieldLabel htmlFor="edit-student-class">Class</FieldLabel>
          <FieldContent>
            <Select
              value={editClassId}
              onValueChange={(value) => {
                setEditClassId(value);
                if (editError) setEditError(null);
              }}>
              <SelectTrigger id="edit-student-class">
                <SelectValue placeholder="Select class">
                  {selectedEditClass?.name ?? 'Select class'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {state.persisted.classes.map((entry) => (
                  <SelectItem key={entry.id} value={entry.id}>
                    {entry.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {editError ? <FieldError>{editError}</FieldError> : null}
          </FieldContent>
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleSaveEdit}
            disabled={!selectedEditClass}>
            Save Changes
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Render one roster entry with its attendance and confirmed removal actions. */
function StudentRow({
  student,
  handleOpenEdit,
}: {
  student: Student;
  handleOpenEdit: (id: string) => void;
}) {
  const { actions } = useAppStore();

  /** Keep attendance feedback in sync with the state before the toggle. */
  function handleToggleExcluded() {
    actions.toggleStudentExcluded(student.id);
    const nextStatus = student.status === 'active' ? 'excluded' : 'active';
    toast.success(
      `${formatStudentName(student.name)} marked as ${nextStatus}.`,
    );
  }

  /** Remove only this student after confirmation. */
  function handleDeleteStudent() {
    actions.deleteStudent(student.id);
    toast.success(`Removed ${formatStudentName(student.name)}.`);
  }
  const isExcluded = student.status === 'excluded';
  return (
    <div className="rounded-lg border border-border/60 bg-background/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-base/relaxed font-medium text-foreground">
            {formatStudentName(student.name)}
          </span>
          <span className="text-sm/relaxed text-muted-foreground/70">
            Added {localRecordDate(student.createdAt)}
          </span>
        </div>
        <Badge
          className={cn(
            'shrink-0 px-2.5 py-1 text-sm/relaxed shadow-sm',
            isExcluded
              ? 'border-destructive/50 bg-destructive/10 text-destructive'
              : 'border-ctp-latte-green/50 bg-ctp-latte-green/10 text-ctp-latte-green',
          )}>
          {isExcluded ? 'Excluded' : 'Active'}
        </Badge>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/40 pt-3">
        <label className="mr-auto flex min-h-[44px] items-center gap-2">
          <Checkbox
            checked={isExcluded}
            onCheckedChange={() => handleToggleExcluded()}
            aria-label={`Mark ${student.name} as absent`}
            className="touch-hitbox cursor-pointer border-accent/25"
          />
          <span className="text-sm/relaxed text-muted-foreground">Absent</span>
        </label>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => handleOpenEdit(student.id)}
          aria-label={`Edit ${formatStudentName(student.name)}`}
          className="min-h-[44px] min-w-[44px]">
          <HugeiconsIcon
            icon={PencilEdit01Icon}
            strokeWidth={2}
            className="size-4"
          />
          <span className="sr-only">Edit</span>
        </Button>

        <DeleteConfirmation
          trigger={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete ${formatStudentName(student.name)}`}
              className="min-h-[44px] min-w-[44px]">
              <HugeiconsIcon
                icon={Delete02Icon}
                strokeWidth={2}
                className="size-4 text-destructive"
              />
              <span className="sr-only">Delete</span>
            </Button>
          }
          title={`Delete ${student.name}?`}
          description="This removes the student from this class roster and generator history."
          onConfirm={handleDeleteStudent}
        />
      </div>
    </div>
  );
}

/** Observe the form once hydration replaces the loading skeleton, only constraining desktop height. */
function useRosterHeight(hydrated: boolean) {
  const [linkedCardHeight, setLinkedCardHeight] = useState<number | null>(null);

  /**
   * Keeps the student list card height aligned to the form card on desktop widths.
   * This prevents long rosters from stretching the outer card; the list scrolls instead.
   */
  useEffect(() => {
    if (!hydrated || !window.matchMedia) return;

    const desktopQuery = window.matchMedia('(min-width: 1024px)');
    let resizeObserver: ResizeObserver | null = null;

    const syncHeight = () => {
      if (!desktopQuery.matches) {
        setLinkedCardHeight(null);
        return;
      }

      const formCard = document.querySelector<HTMLElement>(
        '[data-students-form-card]',
      );
      if (!formCard) return;
      const nextHeight = Math.round(formCard.getBoundingClientRect().height);
      setLinkedCardHeight((currentHeight) =>
        currentHeight === nextHeight ? currentHeight : nextHeight,
      );
    };

    syncHeight();

    const formCard = document.querySelector<HTMLElement>(
      '[data-students-form-card]',
    );
    if (formCard && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => syncHeight());
      resizeObserver.observe(formCard);
    }

    const handleViewportChange = () => syncHeight();
    desktopQuery.addEventListener('change', handleViewportChange);
    window.addEventListener('resize', handleViewportChange);

    return () => {
      resizeObserver?.disconnect();
      desktopQuery.removeEventListener('change', handleViewportChange);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [hydrated]);

  return linkedCardHeight;
}
