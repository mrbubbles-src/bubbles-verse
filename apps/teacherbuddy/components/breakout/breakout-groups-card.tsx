'use client';

import type { Student } from '@/lib/models';

import { formatStudentName } from '@/lib/students';

import { useEffect, useMemo, useRef, useState } from 'react';

import { useTheme } from '@bubbles/theme';
import {
  Copy01Icon,
  HugeiconsIcon,
  Tick02Icon,
} from '@bubbles/ui/lib/hugeicons';
import { toast } from '@bubbles/ui/lib/sonner';
import { Button } from '@bubbles/ui/shadcn/button';
import { CardContent } from '@bubbles/ui/shadcn/card';
import { Input } from '@bubbles/ui/shadcn/input';

import { ClassToolHeader } from '@/components/classes/class-tool-header';
import GeneratorCardSkeleton from '@/components/loading/generator-card-skeleton';
import { ToolPanel } from '@/components/ui/tool-panel';
import { useAppStore } from '@/context/app-store';
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard';
import { useCopy } from '@/i18n/client';

const DEFAULT_GROUP_SIZE = 3;

/**
 * Renders breakout room generation controls and the resulting class-scoped student groups.
 */
export default function BreakoutGroupsCard() {
  const { t } = useCopy();

  const { theme } = useTheme();
  const { state, actions } = useAppStore();
  const [groupSizeOverride, setGroupSizeOverride] = useState<number | null>(
    null
  );
  const {
    copy: copyAll,
    isCopied: isAllCopied,
    reset: resetAllCopy,
  } = useCopyToClipboard();
  const { copy: copyGroup, reset: resetGroupCopy } = useCopyToClipboard();
  const [copiedGroupIndex, setCopiedGroupIndex] = useState<number | null>(null);
  const copyGroupTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const activeClassId = state.persisted.activeClassId;

  useEffect(() => {
    return () => {
      if (copyGroupTimeoutRef.current !== null) {
        clearTimeout(copyGroupTimeoutRef.current);
      }
    };
  }, []);

  const activeStudents = useMemo(
    () =>
      state.persisted.students.filter(
        (student) =>
          student.classId === activeClassId && student.status === 'active'
      ),
    [activeClassId, state.persisted.students]
  );

  const persistedGroups = activeClassId
    ? (state.persisted.breakoutGroupsByClass[activeClassId] ?? null)
    : null;

  const groupSizeToUse =
    groupSizeOverride ?? persistedGroups?.groupSize ?? DEFAULT_GROUP_SIZE;
  const canGenerateGroups =
    !!activeClassId && activeStudents.length > 0 && groupSizeToUse > 0;

  const studentById = useMemo(() => {
    return new Map(activeStudents.map((student) => [student.id, student]));
  }, [activeStudents]);

  const groups = useMemo((): Student[][] => {
    if (!persistedGroups) return [];
    return persistedGroups.groupIds
      .map((group) =>
        group
          .map((id) => studentById.get(id))
          .filter((student) => student !== undefined)
      )
      .filter((group) => group.length > 0);
  }, [persistedGroups, studentById]);

  const groupSummary = useMemo(() => {
    return groups
      .map((group, index) => {
        const names = group
          .map((student) => formatStudentName(student.name))
          .join(', ');
        return t('Group {0}: {1}', index + 1, names);
      })
      .join('\n');
  }, [groups, t]);

  /**
   * Randomizes students and chunks them into equally-sized groups.
   */
  const buildGroups = (students: Student[], size: number) => {
    const shuffled = [...students];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      const currentStudent = shuffled[index];
      const swapStudent = shuffled[swapIndex];
      if (!currentStudent || !swapStudent) {
        continue;
      }
      shuffled[index] = swapStudent;
      shuffled[swapIndex] = currentStudent;
    }
    const nextGroups: Student[][] = [];
    for (let index = 0; index < shuffled.length; index += size) {
      nextGroups.push(shuffled.slice(index, index + size));
    }
    return nextGroups;
  };

  if (!state.ui.isHydrated) {
    return <GeneratorCardSkeleton />;
  }

  return (
    <ToolPanel>
      <ClassToolHeader
        title={t('Breakout Rooms')}
        description={t(
          'Shuffle active students into randomized breakout groups.'
        )}
        countLabel={t(
          activeStudents.length === 1 ? '{0} student' : '{0} students',
          activeStudents.length
        )}
        accent="var(--chart-4)"
      />
      <CardContent className="flex flex-col gap-4 text-base/relaxed text-muted-foreground lg:gap-5 xl:gap-6">
        <div className="flex flex-col gap-3 @min-[38rem]/tool:flex-row @min-[38rem]/tool:items-end">
          <label className="flex flex-1 flex-col gap-1 text-sm font-medium text-foreground lg:text-base">
            {t('Group size')}
            <Input
              type="number"
              min={1}
              inputMode="numeric"
              value={groupSizeToUse}
              onChange={(event) => {
                const nextValue = Number(event.target.value);
                if (!Number.isNaN(nextValue)) {
                  setGroupSizeOverride(nextValue);
                }
              }}
              className="h-9 text-base/relaxed placeholder:text-base/relaxed placeholder:text-muted-foreground/70"
            />
          </label>
          <Button
            className="h-9 text-base font-semibold sm:min-w-32"
            disabled={!canGenerateGroups}
            onClick={() => {
              if (!activeClassId) return;
              const size = Math.max(groupSizeToUse, 1);
              const nextGroups = buildGroups(activeStudents, size);
              actions.setBreakoutGroups({
                classId: activeClassId,
                groupSize: size,
                groupIds: nextGroups.map((group) =>
                  group.map((student) => student.id)
                ),
                createdAt: Date.now(),
              });
              setGroupSizeOverride(null);
              resetAllCopy();
              resetGroupCopy();
              if (copyGroupTimeoutRef.current !== null) {
                clearTimeout(copyGroupTimeoutRef.current);
                copyGroupTimeoutRef.current = null;
              }
              setCopiedGroupIndex(null);
            }}>
            {t('Generate Groups')}
          </Button>
          <Button
            variant="secondary"
            className="h-9 text-base font-semibold sm:min-w-32"
            disabled={!groups.length}
            onClick={async () => {
              const ok = await copyAll(groupSummary);
              if (!ok) toast.error(t('Failed to copy to clipboard.'));
            }}>
            {isAllCopied ? t('Copied!') : t('Copy Groups')}
          </Button>
        </div>
        {groups.length ? (
          <div className="flex flex-wrap items-stretch gap-4">
            {groups.map((group, index) => (
              <div
                key={group.map((student) => student.id).join(':')}
                className="flex w-full min-w-0 flex-col rounded-xs bg-card px-4 py-3 wrap-anywhere @min-[38rem]/tool:w-fit @min-[38rem]/tool:min-w-72">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm/relaxed font-medium text-muted-foreground">
                    {t('Group')} {index + 1}
                  </p>
                  <Button
                    disabled={copiedGroupIndex === index}
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    aria-label={
                      copiedGroupIndex === index
                        ? t('Copied group {0}', index + 1)
                        : t('Copy group {0}', index + 1)
                    }
                    onClick={async () => {
                      const names = group
                        .map((student) => formatStudentName(student.name))
                        .join(', ');
                      const ok = await copyGroup(names);
                      if (!ok) {
                        toast.error(t('Failed to copy to clipboard.'));
                        return;
                      }
                      setCopiedGroupIndex(index);
                      if (copyGroupTimeoutRef.current !== null) {
                        clearTimeout(copyGroupTimeoutRef.current);
                      }
                      copyGroupTimeoutRef.current = setTimeout(() => {
                        setCopiedGroupIndex(null);
                        copyGroupTimeoutRef.current = null;
                      }, 2000);
                    }}>
                    {copiedGroupIndex === index ? (
                      <HugeiconsIcon
                        icon={Tick02Icon}
                        strokeWidth={2}
                        className={
                          theme === 'dark'
                            ? 'text-ctp-mocha-green'
                            : 'text-ctp-latte-green'
                        }
                      />
                    ) : (
                      <HugeiconsIcon
                        icon={Copy01Icon}
                        strokeWidth={2}
                        className="text-muted-foreground"
                      />
                    )}
                  </Button>
                </div>
                <p className="mt-2 text-lg/relaxed text-foreground">
                  {group
                    .map((student) => formatStudentName(student.name))
                    .join(', ')}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex min-h-[100px] flex-col justify-center rounded-xs bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground lg:text-base">
              {t('Generate groups to see the breakout room list.')}
            </p>
            {!activeClassId ? (
              <p className="mt-2 text-xs text-muted-foreground lg:text-sm">
                {t('Add and select a class to begin.')}
              </p>
            ) : !activeStudents.length ? (
              <p className="mt-2 text-xs text-muted-foreground lg:text-sm">
                {t('Add or re-enable students to begin.')}
              </p>
            ) : null}
          </div>
        )}
      </CardContent>
    </ToolPanel>
  );
}
