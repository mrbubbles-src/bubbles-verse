'use client';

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
} from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import ClassSelector from '@/components/classes/class-selector';
import { useAppStore } from '@/context/app-store';
import { useCopy } from '@/i18n/client';
import {
  ProjectDetails,
  ProjectRoster,
  useProjectStudents,
} from './project-roster';

const DEFAULT_GROUP_SIZE = '3';

type GroupMode = 'none' | 'grouped';

/**
 * Renders the project list builder form for creating student project rosters.
 * Collects project details, student selections, and optional grouping rules.
 */
export default function ProjectListBuilder() {
  const { state } = useAppStore();
  if (!state.ui.isHydrated) return null;
  return <ProjectForm key={state.persisted.activeClassId} />;
}

/** Scope a new list and its temporary selection to one active class. */
function ProjectForm() {
  const { t } = useCopy();

  const { state, actions } = useAppStore();
  const activeClassId = state.persisted.activeClassId;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [details, setDetails] = useState({
    name: '',
    projectType: '',
    description: '',
  });
  const { name, projectType, description } = details;
  const [groupMode, setGroupMode] = useState<GroupMode>('none');
  const [groupSize, setGroupSize] = useState(DEFAULT_GROUP_SIZE);
  const [includeExcluded, setIncludeExcluded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const students = useProjectStudents();

  const visibleStudents = useMemo(
    () =>
      includeExcluded
        ? students
        : students.filter((student) => student.status === 'active'),
    [includeExcluded, students]
  );

  const orderedSelectedIds = useMemo(() => {
    const selected = new Set(selectedIds);
    return visibleStudents
      .filter((student) => selected.has(student.id))
      .map((student) => student.id);
  }, [visibleStudents, selectedIds]);

  /** Clear stale success and validation messages whenever the draft changes. */
  const clearFeedback = () => {
    setNotice(null);
    setError(null);
  };

  const toggleSelection = (id: string) => {
    clearFeedback();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id]
    );
  };

  const handleCreateList = () => {
    if (!activeClassId) {
      const message = t(
        'Create and select a class before building a project list.'
      );
      setError(message);
      toast.error(message);
      return;
    }
    const trimmedName = name.trim();
    const trimmedType = projectType.trim();
    if (!trimmedName || !trimmedType) {
      const message = t('Enter both a project name and project type.');
      setError(message);
      toast.error(message);
      return;
    }
    if (!orderedSelectedIds.length) {
      const message = t('Select at least one student to continue.');
      setError(message);
      toast.error(message);
      return;
    }

    const groups: string[][] = [];
    if (groupMode === 'grouped') {
      const size = Number(groupSize);
      if (!Number.isSafeInteger(size) || size < 2) {
        const message = t('Enter a group size of 2 or more.');
        setError(message);
        toast.error(message);
        return;
      }
      for (let index = 0; index < orderedSelectedIds.length; index += size) {
        groups.push(orderedSelectedIds.slice(index, index + size));
      }
    }

    actions.createProjectList(
      trimmedName,
      trimmedType,
      description,
      orderedSelectedIds,
      groups
    );
    setDetails({ name: '', projectType: '', description: '' });
    setSelectedIds([]);
    setGroupMode('none');
    setGroupSize(DEFAULT_GROUP_SIZE);
    setError(null);
    toast.success(
      groups.length
        ? t(
            'Project list saved with {0}.',
            t(groups.length === 1 ? '{0} group' : '{0} groups', groups.length)
          )
        : t('Project list saved.')
    );
    setNotice(t('Project list saved.'));
  };

  return (
    <Card className="relative overflow-hidden rounded-xl border-border/50 py-6 shadow-md lg:gap-6 xl:gap-8 xl:py-8">
      <div
        className="absolute top-0 left-0 h-full w-1 rounded-l-xl"
        style={{ backgroundColor: 'var(--chart-5)', opacity: 0.6 }}
      />
      <CardHeader className="px-6 xl:px-8">
        <CardTitle className="text-xl font-bold tracking-tight">
          {t('Create a project list')}
        </CardTitle>
        <CardDescription className="text-base/relaxed">
          {t(
            'Choose students from your roster and save them as a project-ready list or group set.'
          )}
        </CardDescription>
        <ClassSelector compact />
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-6 text-base/relaxed text-muted-foreground lg:gap-5 xl:gap-6 xl:px-8">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="flex flex-col gap-4">
            <ProjectDetails
              value={details}
              onChange={(fields) => {
                setDetails(fields);
                clearFeedback();
              }}
            />
            <Field>
              <FieldLabel htmlFor="grouping" className="text-lg/relaxed">
                {t('Grouping')}
              </FieldLabel>
              <FieldContent>
                <Select
                  value={groupMode}
                  onValueChange={(value) => {
                    if (value === 'none' || value === 'grouped') {
                      setGroupMode(value);
                      clearFeedback();
                    }
                  }}>
                  <SelectTrigger
                    id="grouping"
                    className="h-9 w-full text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70">
                    <SelectValue>
                      {groupMode === 'grouped'
                        ? t('Create groups')
                        : t('Individual list')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" className="text-base/relaxed">
                      {t('Individual list')}
                    </SelectItem>
                    <SelectItem value="grouped" className="text-base/relaxed">
                      {t('Create groups')}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FieldDescription className="text-base/relaxed text-muted-foreground/70">
                  {t('Build a list of individual students or auto-group them.')}
                </FieldDescription>
              </FieldContent>
            </Field>
            {groupMode === 'grouped' ? (
              <Field>
                <FieldLabel htmlFor="group-size">{t('Group size')}</FieldLabel>
                <FieldContent>
                  <Input
                    id="group-size"
                    type="number"
                    min={2}
                    value={groupSize}
                    onChange={(event) => {
                      setGroupSize(event.target.value);
                      clearFeedback();
                    }}
                    className="h-9 text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
                  />
                  <FieldDescription className="text-base/relaxed text-muted-foreground/70">
                    {t(
                      'Groups will be created in alphabetical order based on the students you select.'
                    )}
                  </FieldDescription>
                </FieldContent>
              </Field>
            ) : null}
          </div>
          <ProjectRoster
            mode="create"
            visible={visibleStudents}
            selected={new Set(orderedSelectedIds)}
            includeAbsent={includeExcluded}
            onIncludeAbsent={(next) => {
              setIncludeExcluded(next);
              clearFeedback();
            }}
            onToggle={toggleSelection}
            onSelectAll={() => {
              setSelectedIds(visibleStudents.map((student) => student.id));
              clearFeedback();
            }}
            onClear={() => {
              setSelectedIds([]);
              clearFeedback();
            }}
          />
        </div>
        {error ? <FieldError>{error}</FieldError> : null}
        {notice ? (
          <p className="text-base/relaxed text-muted-foreground">{notice}</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={handleCreateList}
            className="h-9 w-full text-base font-semibold sm:w-auto">
            {t('Save Project List')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
