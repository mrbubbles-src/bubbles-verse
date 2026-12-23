'use client';

import { clearTimer, loadTimer, saveTimer } from '@/lib/storage';

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

/** Bound a number to the supported duration or remaining time. */
const clampToRange = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** Accept partial input while keeping the displayed duration within clock limits. */
const normalizeTimeValue = (value: string, max: number) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return 0;
  return clampToRange(parsed, 0, max);
};

/**
 * Formats a duration in seconds as `HH:MM:SS`.
 * Accepts non-negative second values and returns a zero-padded clock string.
 */
export const formatTime = (totalSeconds: number) => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes
    .toString()
    .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
};

const DEFAULT_ALERT_THRESHOLDS = [600, 300, 60, 0];

export type UseTimerOptions = {
  alertThresholds?: number[];
  alertDuration?: number;
};

export type UseTimerReturn = {
  configuredTotal: number;
  setDuration: (seconds: number) => void;
  displaySeconds: number;
  formattedTime: string;
  isRunning: boolean;
  isAlerting: boolean;

  hours: string;
  minutes: string;
  seconds: string;
  setHours: (value: string) => void;
  setMinutes: (value: string) => void;
  setSeconds: (value: string) => void;

  start: () => void;
  pause: () => void;
  reset: () => void;

  hasTimeConfigured: boolean;
};

type ClockInput = 'hours' | 'minutes' | 'seconds';
type ClockSnapshot = Record<ClockInput, string> & {
  remaining: number | null;
  deadline: number | null;
};

const emptyClock: ClockSnapshot = {
  hours: '0',
  minutes: '0',
  seconds: '0',
  remaining: null,
  deadline: null,
};

/** Interpret edited fields consistently when starting, displaying and persisting a countdown. */
function configuredSeconds(clock: ClockSnapshot) {
  return (
    normalizeTimeValue(clock.hours, 99) * 3600 +
    normalizeTimeValue(clock.minutes, 59) * 60 +
    normalizeTimeValue(clock.seconds, 59)
  );
}

/** Apply presets as one edit so observers never see a partially updated clock. */
function fieldsFor(total: number) {
  return {
    hours: String(Math.floor(total / 3600)),
    minutes: String(Math.floor((total % 3600) / 60)),
    seconds: String(total % 60),
  };
}

/** Translate the saved timestamp to a wall-clock deadline, including time spent away. */
function restoreClock(): ClockSnapshot {
  const saved = loadTimer();
  if (!saved) return emptyClock;
  const total = saved.configuredTotalSeconds;
  const now = Date.now();
  const deadline = saved.isRunning
    ? Math.min(saved.savedAt, now) + saved.remainingSeconds * 1000
    : null;
  const left =
    deadline === null
      ? saved.remainingSeconds
      : Math.ceil((deadline - now) / 1000);
  if (left <= 0) clearTimer();
  return {
    ...fieldsFor(total),
    remaining: left > 0 ? left : null,
    deadline: left > 0 ? deadline : null,
  };
}

/** Own a single local countdown. Subscribers see stable snapshots, including during hydration. */
function createClock() {
  let snapshot = emptyClock;
  let restored = false;
  let savedAt = 0;
  const listeners = new Set<() => void>();

  /** Persist at the start of the displayed second to avoid drifting after a delayed tick. */
  function persist(seconds: number, at: number) {
    savedAt = at;
    saveTimer({
      configuredTotalSeconds: configuredSeconds(snapshot),
      remainingSeconds: seconds,
      isRunning: snapshot.deadline !== null,
      savedAt: at,
    });
  }

  /** Replace the snapshot once per event and notify only mounted subscribers. */
  function publish(next: ClockSnapshot) {
    snapshot = next;
    for (const listener of listeners) listener();
  }

  return {
    read: () => snapshot,
    subscribe(notify: () => void) {
      if (!restored) {
        snapshot = restoreClock();
        savedAt = Date.now();
        restored = true;
      }
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    configure(fields: Partial<Record<ClockInput, string>>) {
      clearTimer();
      publish({ ...snapshot, ...fields, remaining: null, deadline: null });
    },
    start() {
      const seconds = snapshot.remaining || configuredSeconds(snapshot);
      if (seconds <= 0 || snapshot.deadline !== null) return;
      const now = Date.now();
      publish({
        ...snapshot,
        remaining: seconds,
        deadline: now + seconds * 1000,
      });
      persist(seconds, now);
    },
    pause() {
      const { deadline, remaining } = snapshot;
      if (deadline === null || remaining === null) return;
      const now = Date.now();
      const left = clampToRange(
        Math.ceil((deadline - now) / 1000),
        0,
        remaining
      );
      publish({ ...snapshot, remaining: left, deadline: null });
      if (left) persist(left, now);
      else clearTimer();
    },
    tick() {
      const { deadline, remaining } = snapshot;
      if (deadline === null || remaining === null) return;
      const now = Date.now();
      const left = clampToRange(
        Math.ceil((deadline - now) / 1000),
        0,
        remaining
      );
      if (left === remaining) return;
      publish({
        ...snapshot,
        remaining: left,
        deadline: left > 0 ? deadline : null,
      });
      if (!left) clearTimer();
      else if (now - savedAt >= 60_000) persist(left, deadline - left * 1000);
      return { from: remaining, to: left };
    },
  };
}

/** Connect the classroom clock to React. Fire each crossed alert once, even after a delayed tick. */
export function useTimer(options: UseTimerOptions = {}): UseTimerReturn {
  const { alertThresholds = DEFAULT_ALERT_THRESHOLDS, alertDuration = 5000 } =
    options;
  const [clock] = useState(createClock);
  const state = useSyncExternalStore(
    clock.subscribe,
    clock.read,
    () => emptyClock
  );
  const total = configuredSeconds(state);
  const displaySeconds = state.remaining ?? total;
  const [isAlerting, setIsAlerting] = useState(false);
  const alertTimeout = useRef<number | undefined>(undefined);

  /** Clear both visual warnings and their scheduled reset on manual actions. */
  function stopAlert() {
    window.clearTimeout(alertTimeout.current);
    setIsAlerting(false);
  }

  const tick = useEffectEvent(() => {
    const range = clock.tick();
    if (
      !range ||
      !alertThresholds.some((value) => value >= range.to && value < range.from)
    )
      return;
    window.clearTimeout(alertTimeout.current);
    setIsAlerting(true);
    alertTimeout.current = window.setTimeout(
      () => setIsAlerting(false),
      alertDuration
    );
  });

  useEffect(() => {
    if (state.deadline === null) return;
    const advance = () => tick();
    const interval = window.setInterval(advance, 1000);
    document.addEventListener('visibilitychange', advance);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', advance);
    };
  }, [state.deadline]);

  useEffect(() => () => window.clearTimeout(alertTimeout.current), []);

  /** Changing a field cancels the current run but leaves the other fields intact. */
  function edit(fields: Partial<Record<ClockInput, string>> = {}) {
    stopAlert();
    clock.configure(fields);
  }

  return {
    configuredTotal: total,
    setDuration: (seconds) =>
      edit(
        fieldsFor(
          Number.isFinite(seconds)
            ? clampToRange(Math.floor(seconds), 0, 359999)
            : 0
        )
      ),
    displaySeconds,
    formattedTime: formatTime(displaySeconds),
    isRunning: state.deadline !== null,
    isAlerting,
    hours: state.hours,
    minutes: state.minutes,
    seconds: state.seconds,
    setHours: (value) => edit({ hours: value }),
    setMinutes: (value) => edit({ minutes: value }),
    setSeconds: (value) => edit({ seconds: value }),
    start: () => {
      stopAlert();
      clock.start();
    },
    pause: () => {
      stopAlert();
      clock.pause();
    },
    reset: () => edit(),
    hasTimeConfigured: total > 0,
  };
}
