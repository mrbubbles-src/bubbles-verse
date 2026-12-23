'use client';

import type { ProjectList, Student } from '@/lib/models';

import { localRecordDate } from '@/lib/local-date';
import { formatStudentName } from '@/lib/students';

import { useMemo, useState } from 'react';

import { Badge } from '@bubbles/ui/shadcn/badge';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';
import { FieldError } from '@bubbles/ui/shadcn/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import ClassSelector from '@/components/classes/class-selector';
import { DeleteConfirmation } from '@/components/utility/delete-confirmation';
import { useAppStore } from '@/context/app-store';
import { useCopy } from '@/i18n/client';
import {
  ProjectDetails,
  ProjectRoster,
  useProjectStudents,
} from './project-roster';

type Members = Pick<ProjectList, 'studentIds' | 'groups'>;

/** Keep only students from this class in an editable draft. Opening a list never writes to storage. */
function editableList(
  list: ProjectList,
  students: ReadonlyMap<string, Student>
): ProjectList {
  const members = new Set(list.studentIds.filter((id) => students.has(id)));
  if (!list.groups.length) return { ...list, studentIds: [...members] };
  const groups = list.groups.map((group) =>
    group.filter((id) => members.delete(id))
  );
  // Preserve unassigned members from older data in the last group.
  groups.at(-1)?.push(...members);
  return { ...list, groups, studentIds: groups.flat() };
}

/** Render a group or individual list, with membership controls only for the open draft. */
function ProjectMembers({
  list,
  students,
  onChange,
}: {
  list: ProjectList;
  students: ReadonlyMap<string, Student>;
  onChange?: (values: Members) => void;
}) {
  const { t } = useCopy();

  const { groups, studentIds } = list;
  const groupOptions = groups.map((_, index) => ({
    id: String(index),
    label: t('Group {0}', index + 1),
  }));

  /** Remove a member or move them to exactly one existing group. */
  function assign(id: string, target?: number) {
    if (target !== undefined && !groups[target]) return;
    const next = groups.map((group, index) => {
      const others = group.filter((member) => member !== id);
      return index === target ? [...others, id] : others;
    });
    onChange?.({
      studentIds: groups.length
        ? next.flat()
        : studentIds.filter((member) => member !== id),
      groups: next,
    });
  }

  /** Show a member with their group picker or as a read-only badge. */
  function member(id: string, group?: number) {
    const student = students.get(id);
    if (!student) return null;
    const name = formatStudentName(student.name);
    if (!onChange)
      return (
        <Badge
          key={id}
          variant="default"
          className="border-card/50 p-2.5 text-base/relaxed shadow-sm">
          {name}
        </Badge>
      );
    return (
      <div
        key={id}
        className="flex flex-wrap items-center gap-2 rounded-md border border-border/60 px-2 py-1 text-base/relaxed">
        <span className="font-medium">{name}</span>
        {group !== undefined && (
          <Select
            value={String(group)}
            onValueChange={(value) => {
              if (value != null && Number(value) !== group)
                assign(id, Number(value));
            }}>
            <SelectTrigger
              aria-label={t('Group for {0}', name)}
              className="w-28 text-base/relaxed">
              <SelectValue>{groupOptions[group]?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {groupOptions.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('Remove {0}', name)}
          className="text-destructive hover:text-destructive/80"
          onClick={() => assign(id)}>
          {t('Remove')}
        </Button>
      </div>
    );
  }

  if (!groups.length)
    return (
      <div className="flex flex-wrap gap-2">
        {studentIds.map((id) => member(id))}
      </div>
    );
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {groupOptions.map(({ id, label }) => {
        const index = Number(id);
        const group =
          groups[index]?.filter((memberId) => students.has(memberId)) ?? [];
        return (
          <div key={id} className="rounded-lg border border-border/60 p-3">
            <p className="text-base/relaxed font-semibold text-muted-foreground">
              {label}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {group.length ? (
                group.map((studentId) => member(studentId, index))
              ) : (
                <p className="text-base/relaxed text-muted-foreground">
                  {t('No students assigned.')}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Show only saved projects and students belonging to the active class. */
export default function ProjectListView() {
  const { t } = useCopy();

  const { state } = useAppStore();
  const { activeClassId, projectLists } = state.persisted;
  const students = useProjectStudents();
  const studentMap = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students]
  );
  const lists = useMemo(
    () =>
      projectLists
        .filter((list) => list.classId === activeClassId)
        .sort((a, b) => b.createdAt - a.createdAt),
    [activeClassId, projectLists]
  );
  const [editingListId, setEditingListId] = useState<string | null>(null);
  if (!state.ui.isHydrated) return null;
  if (!lists.length) {
    return (
      <Card className="relative overflow-hidden rounded-xl border-border/50 py-6 shadow-md lg:gap-6 xl:gap-8 xl:py-8">
        <div
          className="absolute top-0 left-0 h-full w-1 rounded-l-xl"
          style={{ backgroundColor: 'var(--chart-5)', opacity: 0.6 }}
        />
        <CardHeader className="px-6 xl:px-8">
          <CardTitle className="text-xl font-bold tracking-tight">
            {t('Saved project lists')}
          </CardTitle>
          <ClassSelector compact />
        </CardHeader>
        <CardContent className="px-6 text-base/relaxed text-muted-foreground xl:px-8">
          <p className="text-sm">
            {t('Your saved project lists will appear here.')}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ClassSelector />
      {lists.map((list) => (
        <SavedProject
          key={list.id}
          list={list}
          students={studentMap}
          editing={editingListId === list.id}
          onEditing={setEditingListId}
        />
      ))}
    </div>
  );
}

/** Keep saved metadata visible and discard unsaved fields when another list is opened. */
function SavedProject({
  list,
  students,
  editing,
  onEditing,
}: {
  list: ProjectList;
  students: ReadonlyMap<string, Student>;
  editing: boolean;
  onEditing: (id: string | null) => void;
}) {
  const { t, language } = useCopy();

  const { actions } = useAppStore();
  const [draft, setDraft] = useState<ProjectList | null>(null);
  const [includeAbsent, setIncludeAbsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = editing ? draft : null;
  const selected = new Set(current?.studentIds);

  /** Start from the persisted list each time rather than reopening an abandoned draft. */
  function start() {
    setDraft(editableList(list, students));
    setIncludeAbsent(false);
    setError(null);
    onEditing(list.id);
  }

  /** Submit validated metadata and the same membership shown in the editor. */
  function save() {
    if (!current) return;
    if (!current.name.trim() || !current.projectType.trim()) {
      setError(t('Enter both a project name and project type.'));
      return;
    }
    if (!current.studentIds.length) {
      setError(t('Select at least one student to continue.'));
      return;
    }
    actions.updateProjectList(
      list.id,
      current.name,
      current.projectType,
      current.description,
      current.studentIds,
      current.groups
    );
    onEditing(null);
  }

  /** Append a new class member at most once, using the last group when grouped. */
  function add(id: string) {
    if (!current || selected.has(id) || !students.has(id)) return;
    setError(null);
    setDraft({
      ...current,
      studentIds: [...current.studentIds, id],
      groups: current.groups.map((group, index) =>
        index === current.groups.length - 1 ? [...group, id] : group
      ),
    });
  }

  return (
    <Card className="relative overflow-hidden rounded-xl border-border/50 py-6 shadow-md lg:gap-6 xl:gap-8 xl:py-8">
      <div
        className="absolute top-0 left-0 h-full w-1 rounded-l-xl"
        style={{ backgroundColor: 'var(--chart-5)', opacity: 0.6 }}
      />
      <CardHeader className="flex flex-col gap-2 px-6 sm:flex-row sm:items-center sm:justify-between xl:px-8">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-xl font-bold tracking-tight">
            {list.name}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="text-base/relaxed">
              {localRecordDate(list.createdAt, language)}
            </span>
            <span aria-hidden="true">•</span>
            <span className="text-base/relaxed">{list.projectType}</span>
            <Badge
              variant="outline"
              className="border-accent/50 p-2.5 text-sm shadow-sm">
              {list.groups.length ? t('Grouped') : t('Individual list')}
            </Badge>
          </div>
          {list.description ? (
            <p className="text-base/relaxed text-muted-foreground">
              {list.description}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {current ? (
            <>
              <Button
                size="sm"
                className="bg-ctp-latte-green text-ctp-latte-base dark:bg-ctp-mocha-green dark:text-ctp-mocha-base"
                onClick={save}>
                {t('Save changes')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onEditing(null)}>
                {t('Cancel')}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="secondary" onClick={start}>
              {t('Edit list')}
            </Button>
          )}
          <DeleteConfirmation
            title={t('Delete this project list?')}
            description={t('This removes the list from your saved projects.')}
            confirmLabel="Delete List"
            trigger={
              <Button variant="destructive" size="sm">
                {t('Delete')}
              </Button>
            }
            onConfirm={() => {
              if (editing) onEditing(null);
              actions.deleteProjectList(list.id);
            }}
          />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-6 text-base/relaxed text-muted-foreground lg:gap-5 xl:gap-6 xl:px-8">
        {current ? (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="flex flex-col gap-4">
              <ProjectDetails
                value={current}
                onChange={(fields) => {
                  setDraft({ ...current, ...fields });
                  setError(null);
                }}
                editing
              />
              {error ? <FieldError>{error}</FieldError> : null}
            </div>
            <ProjectRoster
              mode="edit"
              visible={[...students.values()].filter(
                (s) => includeAbsent || s.status === 'active'
              )}
              includeAbsent={includeAbsent}
              onIncludeAbsent={setIncludeAbsent}
              selected={selected}
              onAdd={add}
            />
          </div>
        ) : null}
        <ProjectMembers
          list={current ?? list}
          students={students}
          onChange={
            current
              ? (members) => {
                  setDraft({ ...current, ...members });
                  setError(null);
                }
              : undefined
          }
        />
      </CardContent>
    </Card>
  );
}
