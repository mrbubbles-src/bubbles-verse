'use client';

import {
  formatLogTime,
  getTodayString,
  getWeeksElapsedInLevel,
} from '@/lib/dates';
import { calculateDailyXp } from '@/lib/xp';

import { useMemo } from 'react';

import { OverXpSection } from '@/components/dashboard/over-xp-section';
import {
  ON_TRACK_TEXT_STYLES,
  StatusBadge,
} from '@/components/dashboard/status-badge';
import { WeeklySummary } from '@/components/dashboard/weekly-summary';
import { XpProgressBar } from '@/components/dashboard/xp-progress-bar';
import { useActivityStore } from '@/hooks/use-activity-store';
import { useLevelStore } from '@/hooks/use-level-store';
import { useCopy } from '@/i18n/client';

/**
 * Displays the primary "Typography Hero" dashboard composition:
 * level context, dominant XP number, progress bar, and immediate meta context.
 * Keeps key progress signals visually adjacent so users parse state at a glance.
 */
export function XpHero() {
  const { t, language } = useCopy();

  const xp = useLevelStore((s) => s.levelState.xp);
  const overXp = useLevelStore((s) => s.levelState.overXp);
  const level = useLevelStore((s) => s.levelState.level);
  const startDate = useLevelStore((s) => s.levelState.startDate);
  const entries = useActivityStore((s) => s.entries);
  const xpToGo = Math.max(0, 100 - xp);
  const today = getTodayString();
  const weeksElapsed = getWeeksElapsedInLevel(startDate, today);
  const displayedWeek = weeksElapsed + 1;
  const weekLabel =
    displayedWeek <= 4
      ? t('Week {0} of 4', displayedWeek)
      : t('Week {0}', displayedWeek);

  const todayEntries = useMemo(() => {
    return entries
      .filter((entry) => entry.date === today)
      .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
  }, [entries, today]);

  const todayTotalMin = todayEntries.reduce((sum, e) => sum + e.durationMin, 0);
  const todayXp = calculateDailyXp(todayTotalMin);

  return (
    <section className="w-full">
      <h1 className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        <span className="sr-only">It Counts · </span>
        Level {level} ·{' '}
        <span className={displayedWeek > 4 ? ON_TRACK_TEXT_STYLES : undefined}>
          {weekLabel}
        </span>
      </h1>
      <div
        className="mt-2 flex items-baseline gap-2"
        aria-label={t('{0} of 100 XP', xp)}>
        <span className="font-heading text-[clamp(4rem,11vw,5rem)] leading-[0.95] font-extrabold tracking-tight text-foreground">
          {xp}
        </span>
        <span className="text-base font-medium text-muted-foreground">
          / 100 XP
        </span>
      </div>

      <div className="mt-3">
        <XpProgressBar />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-full border border-border/70 bg-muted/60 px-3 py-1 text-xs font-medium text-muted-foreground">
          {xpToGo} {t('XP to go')}
        </span>
        <StatusBadge overXp={overXp} />
      </div>

      <div className="mt-6">
        <OverXpSection />
        <WeeklySummary />
      </div>

      <div className="mt-6">
        <div className="flex items-baseline justify-between">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            {t('Today')}
          </p>
          {todayEntries.length > 0 && (
            <p className="text-sm font-semibold text-primary">
              {todayTotalMin} min · {todayXp} XP
            </p>
          )}
        </div>

        {todayEntries.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {t('No entries yet today.')}
          </p>
        ) : (
          <div className="mt-2 grid grid-cols-3 gap-2">
            {todayEntries.map((entry) => (
              <span
                key={entry.id}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-3 py-1 text-xs font-medium text-foreground">
                {entry.durationMin} min
                <span className="text-muted-foreground">
                  {formatLogTime(entry.loggedAt, language)}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
