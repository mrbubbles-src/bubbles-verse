'use client';

import { loadTimerFavorites, saveTimerFavorites } from '@/lib/storage';

import { useCallback, useEffect, useId, useRef, useState } from 'react';

import {
  Add01Icon,
  ArrowDown01Icon,
  FavouriteIcon,
  HugeiconsIcon,
  MinusSignIcon,
  PauseIcon,
  PlayIcon,
  Rotate01Icon,
  VolumeHighIcon,
} from '@bubbles/ui/lib/hugeicons';
import { cn } from '@bubbles/ui/lib/utils';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@bubbles/ui/shadcn/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import { useTimer } from '@/hooks/use-timer';
import { useCopy } from '@/i18n/client';

const TICKING_SRC = '/sounds/alarm-clock-ticking.mp3';
const ALARM_SRC = '/sounds/alarm.mp3';
const DEFAULT_VOLUME = 0.05;

/** All available presets (label + total seconds). */
const PRESETS = [
  { label: '30s', totalSeconds: 30 },
  { label: '1m', totalSeconds: 60 },
  { label: '2m', totalSeconds: 120 },
  { label: '3m', totalSeconds: 180 },
  { label: '5m', totalSeconds: 300 },
  { label: '10m', totalSeconds: 600 },
  { label: '15m', totalSeconds: 900 },
  { label: '20m', totalSeconds: 1200 },
  { label: '25m', totalSeconds: 1500 },
  { label: '30m', totalSeconds: 1800 },
  { label: '45m', totalSeconds: 2700 },
  { label: '1h', totalSeconds: 3600 },
] as const;

/** Formats seconds as a human-readable label like "5m" or "1h 30m". */
function formatPresetLabel(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (s > 0) parts.push(`${s}s`);
  return parts.join(' ') || '0s';
}

/** Keep the two audio elements tied to this mounted clock and its latest volume. */
function useTimerSounds({
  volume,
  displaySeconds,
  isRunning,
  isAlerting,
}: {
  volume: number;
  displaySeconds: number;
  isRunning: boolean;
  isAlerting: boolean;
}) {
  const tickingRef = useRef<HTMLAudioElement | null>(null);
  const alarmRef = useRef<HTMLAudioElement | null>(null);
  const ringing = useRef(false);

  // Create audio elements on the client only
  useEffect(() => {
    if (typeof window === 'undefined') return;
    tickingRef.current = new Audio(TICKING_SRC);
    alarmRef.current = new Audio(ALARM_SRC);
    return () => {
      tickingRef.current?.pause();
      alarmRef.current?.pause();
      tickingRef.current = null;
      alarmRef.current = null;
    };
  }, []);

  // Sound logic: ticking for warnings, alarm when timer hits 0; stop on pause/reset
  useEffect(() => {
    const ticking = tickingRef.current;
    const alarm = alarmRef.current;
    if (!ticking || !alarm) return;

    ticking.volume = volume;
    alarm.volume = volume;

    if (displaySeconds !== 0 || !isAlerting) {
      alarm.pause();
      alarm.currentTime = 0;
    }

    if (isAlerting && isRunning) {
      ticking.loop = true;
      ticking.play().catch(() => {});
    } else {
      ticking.pause();
      ticking.currentTime = 0;
    }

    const finished = isAlerting && displaySeconds === 0;
    if (finished && !ringing.current) alarm.play().catch(() => {});
    ringing.current = finished;
  }, [isRunning, isAlerting, displaySeconds, volume]);
}

/** Read the presets when the popover opens and persist each user change exactly once. */
export function TimerPresets({
  configuredTotal,
  applyPreset,
}: {
  configuredTotal: number;
  applyPreset: (totalSeconds: number) => void;
}) {
  const { t } = useCopy();

  const [favorites, setFavorites] = useState(loadTimerFavorites);
  const currentFavorite = favorites.includes(configuredTotal);
  /** Drop the oldest item only when adding a fourth favorite. */
  function toggleFavorite(totalSeconds: number) {
    const next = favorites.includes(totalSeconds)
      ? favorites.filter((value) => value !== totalSeconds)
      : [...favorites.slice(-2), totalSeconds];
    saveTimerFavorites(next);
    setFavorites(next);
  }
  /** Find the matching preset value string for the Select, or empty for custom. */
  const activePresetValue =
    PRESETS.find(
      (p) => p.totalSeconds === configuredTotal
    )?.totalSeconds.toString() ?? '';

  return (
    <div className="mt-4">
      <p className="text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">
        {t('Presets')}
      </p>
      <div className="mt-2 flex items-center gap-2">
        {/* 3 favorite preset buttons */}
        {favorites.map((fav) => (
          <button
            key={fav}
            type="button"
            onClick={() => applyPreset(fav)}
            className={cn(
              'group touch-hitbox relative h-9 flex-1 rounded-md text-sm font-semibold transition-[background-color,color,scale] active:scale-[0.97]',
              configuredTotal === fav
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-muted/50 text-muted-foreground hover:bg-accent/10 hover:text-foreground'
            )}>
            {formatPresetLabel(fav)}
          </button>
        ))}
      </div>

      {/* Preset selector dropdown + favorite toggle */}
      <div className="mt-2 flex items-center gap-2">
        <Select
          value={activePresetValue}
          onValueChange={(v) => {
            if (v) applyPreset(Number(v));
          }}>
          <SelectTrigger
            aria-label={t('Timer preset')}
            className="h-8 flex-1 text-sm">
            <SelectValue>
              {activePresetValue
                ? formatPresetLabel(Number(activePresetValue))
                : t('Custom time')}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {PRESETS.map((preset) => (
              <SelectItem
                key={preset.totalSeconds}
                value={preset.totalSeconds.toString()}
                className="text-sm">
                <span className="flex w-full items-center justify-between gap-3">
                  <span>{preset.label}</span>
                  {favorites.includes(preset.totalSeconds) ? (
                    <HugeiconsIcon
                      icon={FavouriteIcon}
                      strokeWidth={2}
                      className="size-3 fill-primary text-primary"
                    />
                  ) : null}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          type="button"
          onClick={() => {
            if (configuredTotal > 0) toggleFavorite(configuredTotal);
          }}
          disabled={configuredTotal <= 0}
          className={cn(
            'touch-hitbox flex size-8 shrink-0 items-center justify-center rounded-md transition-colors',
            currentFavorite
              ? 'bg-primary/10 text-primary'
              : 'bg-muted/40 text-muted-foreground hover:bg-accent/10 hover:text-foreground',
            'disabled:opacity-40'
          )}
          aria-label={t('Toggle favorite')}
          aria-pressed={currentFavorite}>
          <HugeiconsIcon
            icon={FavouriteIcon}
            strokeWidth={2}
            className={cn('size-3.5', currentFavorite && 'fill-primary')}
          />
        </button>
      </div>
    </div>
  );
}

/**
 * Renders the classroom timer controls used in the app header.
 * Supports preset favorites, editable time fields, stepper-based adjustment,
 * volume control, and start/pause/reset actions with alert sounds.
 */
export default function QuizTimerCard() {
  const { t } = useCopy();

  const timerId = useId();
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const {
    configuredTotal,
    setDuration,
    formattedTime,
    displaySeconds,
    isRunning,
    isAlerting,
    hours,
    minutes,
    seconds,
    setHours,
    setMinutes,
    setSeconds,
    start,
    pause,
    reset,
    hasTimeConfigured,
  } = useTimer();

  useTimerSounds({ volume, displaySeconds, isRunning, isAlerting });

  const handleVolumeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setVolume(Number(e.target.value) / 100);
    },
    []
  );

  /** Adjust all three fields together within the timer limits. */
  function adjustTime(delta: number) {
    setDuration(configuredTotal + delta);
  }

  /** Auto-select input text on focus for easy overwriting. */
  const handleInputFocus = useCallback(
    (e: React.FocusEvent<HTMLInputElement>) => {
      e.target.select();
    },
    []
  );

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-center gap-2.5 md:flex-nowrap md:justify-start md:gap-3">
      <Popover>
        <PopoverTrigger className="flex max-w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/70 px-3 py-2 text-sm font-semibold tabular-nums shadow-xs md:max-w-none md:gap-3 md:px-4 md:text-base lg:text-lg xl:text-xl 2xl:text-2xl">
          <span
            className={cn(
              'text-foreground',
              isAlerting && 'animate-ping text-destructive'
            )}>
            {formattedTime}
          </span>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            strokeWidth={2}
            className="size-4 text-muted-foreground"
          />
        </PopoverTrigger>
        <PopoverContent
          align="center"
          className="w-[min(92vw,22rem)] p-4 md:w-88">
          {/* Editable time fields */}
          <p className="text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">
            {t('Set time')}
          </p>
          <div className="mt-2 flex items-center justify-center gap-1">
            <div className="flex flex-col items-center gap-1">
              <label
                htmlFor={`${timerId}-h`}
                className="text-[10px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
                {t('Hr')}
              </label>
              <input
                id={`${timerId}-h`}
                type="text"
                inputMode="numeric"
                value={hours}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 2);
                  setHours(v || '0');
                }}
                onFocus={handleInputFocus}
                className="h-11 w-12 rounded-lg border border-border/60 bg-background/80 text-center text-lg font-semibold text-foreground tabular-nums shadow-inner transition-colors outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/30"
              />
            </div>
            <span className="mt-4 text-lg font-bold text-muted-foreground/50">
              :
            </span>
            <div className="flex flex-col items-center gap-1">
              <label
                htmlFor={`${timerId}-m`}
                className="text-[10px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
                Min
              </label>
              <input
                id={`${timerId}-m`}
                type="text"
                inputMode="numeric"
                value={minutes}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 2);
                  const num = Number.parseInt(v || '0', 10);
                  setMinutes(String(Math.min(num, 59)));
                }}
                onFocus={handleInputFocus}
                className="h-11 w-12 rounded-lg border border-border/60 bg-background/80 text-center text-lg font-semibold text-foreground tabular-nums shadow-inner transition-colors outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/30"
              />
            </div>
            <span className="mt-4 text-lg font-bold text-muted-foreground/50">
              :
            </span>
            <div className="flex flex-col items-center gap-1">
              <label
                htmlFor={`${timerId}-s`}
                className="text-[10px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
                {t('Sec')}
              </label>
              <input
                id={`${timerId}-s`}
                type="text"
                inputMode="numeric"
                value={seconds}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 2);
                  const num = Number.parseInt(v || '0', 10);
                  setSeconds(String(Math.min(num, 59)));
                }}
                onFocus={handleInputFocus}
                className="h-11 w-12 rounded-lg border border-border/60 bg-background/80 text-center text-lg font-semibold text-foreground tabular-nums shadow-inner transition-colors outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/30"
              />
            </div>
          </div>

          {/* Fine-tune steppers */}
          <div className="mt-3 flex items-center justify-center gap-1.5">
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="touch-hitbox size-8 shrink-0 rounded-md"
              onClick={() => adjustTime(-60)}
              disabled={configuredTotal < 60}
              aria-label={t('Subtract 1 minute')}>
              <HugeiconsIcon
                icon={MinusSignIcon}
                strokeWidth={2}
                className="size-3.5"
              />
            </Button>
            <button
              type="button"
              onClick={() => adjustTime(-15)}
              disabled={configuredTotal < 15}
              className="touch-hitbox flex h-8 items-center justify-center rounded-md bg-muted/40 px-2 text-muted-foreground transition-colors hover:bg-accent/10 hover:text-foreground active:scale-95 disabled:opacity-40"
              aria-label={t('Subtract 15 seconds')}>
              <span className="text-xs font-bold">−15s</span>
            </button>
            <button
              type="button"
              onClick={() => adjustTime(15)}
              disabled={configuredTotal >= 359999}
              className="touch-hitbox flex h-8 items-center justify-center rounded-md bg-muted/40 px-2 text-muted-foreground transition-colors hover:bg-accent/10 hover:text-foreground active:scale-95 disabled:opacity-40"
              aria-label={t('Add 15 seconds')}>
              <span className="text-xs font-bold">+15s</span>
            </button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="touch-hitbox size-8 shrink-0 rounded-md"
              onClick={() => adjustTime(60)}
              disabled={configuredTotal >= 359999}
              aria-label={t('Add 1 minute')}>
              <HugeiconsIcon
                icon={Add01Icon}
                strokeWidth={2}
                className="size-3.5"
              />
            </Button>
          </div>

          <TimerPresets
            configuredTotal={configuredTotal}
            applyPreset={setDuration}
          />

          {/* Volume */}
          <div className="mt-4">
            <div className="flex items-center gap-2">
              <HugeiconsIcon
                icon={VolumeHighIcon}
                strokeWidth={2}
                className="size-3.5 text-muted-foreground"
              />
              <p className="text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">
                {t('Volume')}
              </p>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={handleVolumeChange}
                style={
                  {
                    '--slider-pct': `${Math.round(volume * 100)}%`,
                  } as React.CSSProperties
                }
                className="timer-volume-slider touch-hitbox h-2 flex-1 cursor-pointer appearance-none rounded-full bg-muted"
                aria-label={t('Timer volume')}
              />
              <span className="w-8 text-right text-sm text-muted-foreground tabular-nums">
                {Math.round(volume * 100)}%
              </span>
            </div>
          </div>
        </PopoverContent>
      </Popover>
      <div className="flex items-center gap-1.5 md:gap-2">
        <Button
          size="icon-lg"
          variant="ghost"
          onClick={start}
          disabled={!hasTimeConfigured || isRunning}
          aria-label={t('Start timer')}>
          <HugeiconsIcon
            icon={PlayIcon}
            strokeWidth={2}
            className="size-5 text-ctp-latte-green dark:text-ctp-mocha-green"
          />
        </Button>
        <Button
          size="icon-lg"
          variant="ghost"
          onClick={pause}
          disabled={!isRunning}
          aria-label={t('Pause timer')}>
          <HugeiconsIcon
            icon={PauseIcon}
            strokeWidth={2}
            className="size-5 text-ctp-latte-peach dark:text-ctp-mocha-peach"
          />
        </Button>
        <Button
          size="icon-lg"
          variant="ghost"
          onClick={reset}
          aria-label={t('Reset timer')}>
          <HugeiconsIcon
            icon={Rotate01Icon}
            strokeWidth={2}
            className="size-5 text-ctp-latte-red dark:text-ctp-mocha-red"
          />
        </Button>
      </div>
    </div>
  );
}
