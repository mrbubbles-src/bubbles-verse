'use client';

import { getOverXpPace, LEVEL_DEFINITIONS } from '@/lib/levels';

import { useState } from 'react';

import { redirect, useRouter } from 'next/navigation';

import { startVt } from '@bubbles/theme';
import { Button } from '@bubbles/ui/shadcn/button';

import MainWrapper from '@/components/global/main-wrapper';
import { ConfettiBurst } from '@/components/level-up/confetti-burst';
import { ActivitySkeleton } from '@/components/shared/activity-snapshot';
import { useLevelStore } from '@/hooks/use-level-store';
import { useUiStore } from '@/hooks/use-ui-store';
import { useCopy } from '@/i18n/client';

const PACE_LABELS = {
  'on-track': 'On track',
  'slightly-over': 'Slightly over',
  'well-over': 'Well over',
} as const;

/**
 * Level-up celebration page. Accessible only when the user is eligible.
 * Verify the local XP snapshot before redirecting an ineligible visitor.
 * Shows the completed-level summary and a single calm CTA to start the next level.
 */
export default function LevelUpPage() {
  const { t, label, href } = useCopy();

  const router = useRouter();
  const isEligible = useLevelStore((s) => s.isEligible);
  const levelState = useLevelStore((s) => s.levelState);
  const triggerLevelUp = useLevelStore((s) => s.triggerLevelUp);

  const ready = useUiStore((s) => s.hydration === 'ready');
  const [advancing, setAdvancing] = useState(false);
  if (!ready) return <ActivitySkeleton />;
  if (advancing) return null;
  if (!isEligible) return redirect(href());

  const { level, xp, overXp } = levelState;
  const nextLevel = level + 1;
  const nextDefinition = LEVEL_DEFINITIONS.find((d) => d.level === nextLevel);
  const pace = getOverXpPace(overXp);

  /** Trigger the level-up state mutation and navigate home via View Transition. */
  function handleStartNextLevel() {
    startVt(() => {
      setAdvancing(true);
      triggerLevelUp();
      router.push(href());
    });
  }

  return (
    <div className="relative min-h-svh">
      <MainWrapper>
        <ConfettiBurst />
        <h1 className="font-heading text-3xl font-extrabold tracking-tight">
          Level {level} {t('complete')}
        </h1>

        {/* Completed level summary */}
        <div className="w-full space-y-2 rounded-xl bg-muted/40 px-4 py-4 text-sm">
          <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
            Level {level} {t('summary')}
          </p>
          <div className="flex items-baseline gap-1">
            <span className="font-heading text-4xl font-extrabold">{xp}</span>
            <span className="text-muted-foreground">{t('XP total')}</span>
          </div>
          {overXp > 0 && (
            <p className="text-muted-foreground">
              <span className="font-medium text-foreground">
                +{overXp} {t('XP over')}
              </span>
              {' · '}
              <span>{label(PACE_LABELS[pace])}</span>
            </p>
          )}
        </div>

        {/* Next level requirements */}
        {nextDefinition && (
          <div className="w-full space-y-3 rounded-xl bg-muted/40 px-4 py-4 text-sm">
            <p className="font-medium text-foreground">
              Level {nextLevel} {t('requirements')}
            </p>
            <ul className="space-y-0.5 text-muted-foreground">
              {nextDefinition.requirements.map((req) => (
                <li key={req}>{label(req)}</li>
              ))}
            </ul>

            <p className="font-medium text-foreground">{t('Unlocked')}</p>
            <ul className="space-y-0.5 text-muted-foreground">
              {nextDefinition.unlockedAbilities.map((ability) => (
                <li key={ability}>{label(ability)}</li>
              ))}
            </ul>
          </div>
        )}
        <Button
          size="lg"
          className="mt-4 h-12 w-full px-8 text-base font-semibold"
          onClick={handleStartNextLevel}>
          {t('Start Level')} {nextLevel}
        </Button>
      </MainWrapper>
    </div>
  );
}
