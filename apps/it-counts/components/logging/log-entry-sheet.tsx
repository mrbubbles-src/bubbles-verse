'use client';

import { getTodayString, getWeekStart, parseLocalDate } from '@/lib/dates';
import { getRandomMessage } from '@/lib/messages';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@bubbles/ui/shadcn/sheet';

import { ActivityDateInput } from '@/components/logging/activity-date-input';
import { DurationInput } from '@/components/logging/duration-input';
import { TimeRangeInput } from '@/components/logging/time-range-input';
import { MotivationalMessage } from '@/components/shared/motivational-message';
import { useActivityStore } from '@/hooks/use-activity-store';
import {
  LEVEL_ONE_START_DATE_LOCK_KEY,
  useLevelStore,
} from '@/hooks/use-level-store';
import { useSettingsStore } from '@/hooks/use-settings-store';
import { useUiStore } from '@/hooks/use-ui-store';
import { useCopy } from '@/i18n/client';

/** Measure the visible bottom edge on phones with an on-screen keyboard. */
function keyboardHeight() {
  const viewport = window.visualViewport;
  return viewport
    ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    : 0;
}

/** Listen only while the sheet is open so closed forms perform no layout reads. */
function subscribeKeyboard(notify: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', notify);
  viewport?.addEventListener('scroll', notify);
  return () => {
    viewport?.removeEventListener('resize', notify);
    viewport?.removeEventListener('scroll', notify);
  };
}

const skipKeyboard = () => () => {};
const noOffset = () => 0;

/** Weekly XP threshold for the goal-reached message (matches WeeklySummary). */
const WEEKLY_XP_GOAL = 10;

const AUTO_CLOSE_DELAY_MS = 900;

type InputMode = 'duration' | 'time-range';

type ConfirmationState = {
  /** Today's total daily XP after this log (`calculateDailyXp` on aggregated minutes). */
  dailyXpToday: number;
  message: string;
};

/**
 * Parses a HH:MM clock time into total minutes from midnight.
 * Returns null if empty, malformed, non-integer parts, or out of 0–23 / 0–59.
 */
function parseTimeToMinutes(t: string): number | null {
  if (!t) return null;
  const parts = t.split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Validates start/end time and non-walking minutes, returning errors and the
 * calculated walking duration. `walkingMinutes` is null when inputs are
 * incomplete or invalid.
 */
function computeTimeRange(
  startTime: string,
  endTime: string,
  nonWalking: string
): {
  endTimeError: string | null;
  nonWalkingError: string | null;
  walkingMinutes: number | null;
} {
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);

  if (startMin === null || endMin === null) {
    return { endTimeError: null, nonWalkingError: null, walkingMinutes: null };
  }

  if (endMin <= startMin) {
    return {
      endTimeError: 'End time must be after start time.',
      nonWalkingError: null,
      walkingMinutes: null,
    };
  }

  const totalMin = endMin - startMin;
  const nonWalkingMin = nonWalking ? Number(nonWalking) : 0;

  if (nonWalkingMin > totalMin) {
    return {
      endTimeError: null,
      nonWalkingError: 'Non-walking time exceeds trip duration.',
      walkingMinutes: null,
    };
  }

  return {
    endTimeError: null,
    nonWalkingError: null,
    walkingMinutes: Math.max(0, totalMin - nonWalkingMin),
  };
}

/**
 * Returns `true` when the date string is a valid persisted local calendar day
 * that does not exceed the sheet's current device-local "today" boundary.
 */
function isValidSelectedDate(value: string, maxDate: string): boolean {
  if (value.length === 0) {
    return false;
  }

  try {
    parseLocalDate(value);
    return value <= maxDate;
  } catch {
    return false;
  }
}

/**
 * Owns the activity logging flow: opening the bottom sheet, collecting either
 * a raw duration or a start/end time pair, writing the entry, and showing the
 * inline confirmation before close.
 */
export function LogEntrySheet() {
  const { t, label, language } = useCopy();

  const today = getTodayString();
  const addDurationEntry = useActivityStore((s) => s.addDurationEntry);
  const currentLevel = useLevelStore((s) => s.levelState.level);
  const syncXpFromEntries = useLevelStore((s) => s.syncXpFromEntries);
  const levelOneStartDateLocked = useSettingsStore(
    (s) => s.settings[LEVEL_ONE_START_DATE_LOCK_KEY] === true
  );
  const setSetting = useSettingsStore((s) => s.setSetting);

  const open = useUiStore((s) => s.logSheetOpen);
  const setOpen = useUiStore((s) => s.setLogSheetOpen);
  const [inputMode, setInputMode] = useState<InputMode>('duration');
  const [selectedDate, setSelectedDate] = useState(today);
  const previousDailyMinutes = useActivityStore((s) =>
    s.getDailyTotalMinutes(selectedDate)
  );

  // Duration mode state
  const [durationValue, setDurationValue] = useState('');
  const [durationError, setDurationError] = useState('');
  const [selectedDateError, setSelectedDateError] = useState('');

  // Time-range mode state
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [nonWalking, setNonWalking] = useState('');

  const [confirmation, setConfirmation] = useState<ConfirmationState | null>(
    null
  );
  const keyboardOffset = useSyncExternalStore(
    open ? subscribeKeyboard : skipKeyboard,
    open ? keyboardHeight : noOffset,
    noOffset
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimeoutRef = useRef<number | null>(null);

  const { endTimeError, nonWalkingError, walkingMinutes } = computeTimeRange(
    startTime,
    endTime,
    nonWalking
  );

  const isTimeRangeValid = walkingMinutes !== null;

  useEffect(() => {
    if (!open || inputMode !== 'duration') {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [open, inputMode]);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current !== null) {
        window.clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  /**
   * Resets all transient form state whenever the sheet is dismissed or reopened.
   */
  function resetSheetState() {
    setInputMode('duration');
    setSelectedDate(getTodayString());
    setSelectedDateError('');
    setDurationValue('');
    setDurationError('');
    setStartTime('');
    setEndTime('');
    setNonWalking('');
    setConfirmation(null);
  }

  /**
   * Keeps the sheet state and its delayed auto-close timer in sync with the
   * controlled open state exposed by the shadcn sheet primitive.
   */
  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }

    if (!nextOpen) {
      resetSheetState();
    }

    setOpen(nextOpen);
  }

  /**
   * Validates the active input mode, creates the entry via the store, then
   * mirrors earned XP into level progress and shows the inline confirmation.
   */
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmation) return;

    if (!isValidSelectedDate(selectedDate, today)) {
      setSelectedDateError(t('Choose a valid date.'));
      return;
    }

    let durationMin: number;

    if (inputMode === 'duration') {
      const parsed = Number(durationValue);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        setDurationError(t('Enter whole minutes greater than 0.'));
        return;
      }
      durationMin = parsed;
    } else {
      if (walkingMinutes === null) return;
      durationMin = walkingMinutes;
    }

    const { dailyXpToday, nextEntries } = addDurationEntry(
      durationMin,
      selectedDate
    );
    const shouldEstablishLevelOneAnchor =
      currentLevel === 1 &&
      levelOneStartDateLocked === false &&
      nextEntries.length > 0;

    syncXpFromEntries(
      nextEntries,
      shouldEstablishLevelOneAnchor
        ? { establishLevelOneAnchor: true }
        : undefined
    );
    if (shouldEstablishLevelOneAnchor) {
      setSetting(LEVEL_ONE_START_DATE_LOCK_KEY, true);
    }
    setSelectedDateError('');
    setDurationError('');

    const weekStart = getWeekStart(selectedDate);
    const weeklyXp = useActivityStore.getState().getWeeklyXp(weekStart);
    const goalReachedShownForWeek = useSettingsStore
      .getState()
      .getSetting('goalReachedShownForWeek');
    const isGoalJustReached =
      weeklyXp >= WEEKLY_XP_GOAL && goalReachedShownForWeek !== weekStart;

    if (isGoalJustReached) {
      useSettingsStore
        .getState()
        .setSetting('goalReachedShownForWeek', weekStart);
    }

    setConfirmation({
      dailyXpToday,
      message: isGoalJustReached
        ? getRandomMessage('goal-reached')
        : getRandomMessage('log-confirm'),
    });

    closeTimeoutRef.current = window.setTimeout(() => {
      setOpen(false);
      resetSheetState();
      closeTimeoutRef.current = null;
    }, AUTO_CLOSE_DELAY_MS);
  }

  const submitDisabled =
    confirmation !== null || (inputMode === 'time-range' && !isTimeRangeValid);

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="bottom"
        style={{
          bottom: keyboardOffset,
          maxHeight: `calc(100dvh - ${keyboardOffset}px - 0.75rem)`,
        }}
        className="mx-auto w-full max-w-md overflow-y-auto overscroll-contain rounded-t-xs border-x-0 border-b-0 px-0">
        <div
          className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-border"
          aria-hidden="true"
        />
        <SheetHeader className="gap-2 py-4 pr-12">
          <SheetTitle className="text-lg/relaxed font-semibold">
            {t('Log Activity')}
          </SheetTitle>
          <SheetDescription className="text-sm/relaxed [@media(max-height:30rem)]:sr-only">
            {t('Minutes moved today. Fast in, fast out.')}
          </SheetDescription>
        </SheetHeader>
        <form
          noValidate
          className="flex flex-col gap-5 px-6 pb-6"
          onSubmit={handleSubmit}>
          <ActivityDateInput
            value={selectedDate}
            today={today}
            disabled={confirmation !== null}
            error={selectedDateError}
            onChange={(value) => {
              setSelectedDate(value);
              setSelectedDateError('');
            }}
          />

          {inputMode === 'duration' ? (
            <>
              <DurationInput
                value={durationValue}
                inputRef={inputRef}
                previousDailyMinutes={previousDailyMinutes}
                disabled={confirmation !== null}
                onValueChange={(nextValue) => {
                  setDurationValue(nextValue);
                  if (durationError) {
                    setDurationError('');
                  }
                }}
              />

              {durationError ? (
                <p role="alert" className="-mt-2 text-sm/6 text-destructive">
                  {durationError}
                </p>
              ) : null}

              <button
                type="button"
                disabled={confirmation !== null}
                onClick={() => setInputMode('time-range')}
                className="-mt-2 self-start text-xs/6 text-muted-foreground underline-offset-2 hover:underline disabled:pointer-events-none disabled:opacity-50">
                {t('Use start / end time instead')}
              </button>
            </>
          ) : (
            <>
              <TimeRangeInput
                startTime={startTime}
                endTime={endTime}
                nonWalking={nonWalking}
                endTimeError={endTimeError && label(endTimeError)}
                nonWalkingError={nonWalkingError && label(nonWalkingError)}
                disabled={confirmation !== null}
                onStartTimeChange={setStartTime}
                onEndTimeChange={setEndTime}
                onNonWalkingChange={setNonWalking}
              />

              <button
                type="button"
                disabled={confirmation !== null}
                onClick={() => setInputMode('duration')}
                className="-mt-2 self-start text-xs/6 text-muted-foreground underline-offset-2 hover:underline disabled:pointer-events-none disabled:opacity-50">
                {t('Use duration instead')}
              </button>
            </>
          )}

          {confirmation ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm/6 font-semibold text-foreground tabular-nums">
                {selectedDate !== today
                  ? `${language === 'de' ? selectedDate.split('-').reverse().join('.') : selectedDate}: `
                  : t('Today total: ')}
                {confirmation.dailyXpToday} {t('XP · That counted.')}
              </p>
              <MotivationalMessage
                message={confirmation.message}
                className="text-left"
              />
            </div>
          ) : null}

          <Button
            type="submit"
            size="lg"
            disabled={submitDisabled}
            className="h-12 text-sm font-semibold">
            {t('Log it')}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
