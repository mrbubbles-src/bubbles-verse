'use client';

import { formatStudentName } from '@/lib/students';

import { useMemo } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';
import { Card, CardContent } from '@bubbles/ui/shadcn/card';

import { ClassToolHeader } from '@/components/classes/class-tool-header';
import { useAppStore } from '@/context/app-store';
import { useCopy } from '@/i18n/client';

/**
 * Generator card scoped to the selected class. Shows server-rendered skeleton until hydrated.
 */
export default function GeneratorCard({
  skeleton,
}: {
  skeleton: React.ReactNode;
}) {
  const { t } = useCopy();

  const { state, actions } = useAppStore();
  const activeClassId = state.persisted.activeClassId;

  const activeStudents = useMemo(
    () =>
      state.persisted.students.filter(
        (student) =>
          student.classId === activeClassId && student.status === 'active'
      ),
    [activeClassId, state.persisted.students]
  );

  const remainingStudents = useMemo(() => {
    const used = new Set(state.domain.generator.usedStudentIds);
    return activeStudents.filter((student) => !used.has(student.id));
  }, [activeStudents, state.domain.generator.usedStudentIds]);

  const currentStudent = state.domain.generator.currentStudentId
    ? state.persisted.students.find(
        (student) => student.id === state.domain.generator.currentStudentId
      )
    : null;

  const canGenerate = !!activeClassId && remainingStudents.length > 0;

  if (!state.ui.isHydrated) {
    return <>{skeleton}</>;
  }

  return (
    <Card className="relative overflow-hidden rounded-xl border-border/50 py-6 shadow-md lg:gap-6 xl:gap-8 xl:py-8">
      <div
        className="absolute top-0 left-0 h-full w-1 rounded-l-xl"
        style={{ backgroundColor: 'var(--chart-2)', opacity: 0.6 }}
      />
      <ClassToolHeader
        title={t('Random Student Pick')}
        description={t(
          'Generate a random student without repeats until you reset.'
        )}
        countLabel={t('{0} remaining', remainingStudents.length)}
        accent="var(--chart-2)"
      />
      <CardContent className="flex flex-col gap-4 px-6 text-base/relaxed text-muted-foreground lg:gap-5 xl:gap-6 xl:px-8">
        <div className="flex h-[160px] flex-col justify-center rounded-lg border border-dashed border-border/60 bg-background/60 px-4 py-6 text-center">
          <p className="text-sm font-semibold tracking-[0.2em] text-muted-foreground uppercase lg:text-base">
            {t('Selected Student')}
          </p>
          <p className="mt-3 line-clamp-3 text-xl font-semibold sm:text-2xl lg:text-3xl">
            {currentStudent ? formatStudentName(currentStudent.name) : '—'}
          </p>
          {!activeClassId ? (
            <p className="mt-2 text-sm text-muted-foreground lg:text-base">
              {t('Add and select a class to begin.')}
            </p>
          ) : !activeStudents.length ? (
            <p className="mt-2 text-sm text-muted-foreground lg:text-base">
              {t('Add or re-enable students to begin.')}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            onClick={actions.drawStudent}
            disabled={!canGenerate}
            className="h-9 text-base font-semibold sm:min-w-32">
            {t('Generate Student')}
          </Button>
          <Button
            variant="secondary"
            onClick={actions.resetGenerator}
            disabled={!state.domain.generator.usedStudentIds.length}
            className="h-9 text-base font-semibold sm:min-w-32">
            {t('Reset Generator')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
