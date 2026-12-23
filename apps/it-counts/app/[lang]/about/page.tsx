import { LEVEL_DEFINITIONS } from '@/lib/levels';
import { metadataFor } from '@/lib/social';
import { XP_TIERS } from '@/lib/xp';

import MainWrapper from '@/components/global/main-wrapper';
import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  return metadataFor('about', (await getCopy()).language);
}

/**
 * About page explaining the It Counts concept, XP system, and level rules.
 */
export default async function AboutPage() {
  const { t, label } = await getCopy();

  return (
    <MainWrapper>
      <section className="flex flex-col gap-3">
        <h1 className="font-heading text-2xl font-extrabold tracking-tight">
          {t('About It Counts')}{' '}
          <span className="text-xs text-muted-foreground/70">(v1.0.0)</span>
        </h1>
        <p className="text-sm/relaxed text-muted-foreground">
          {t(
            'It Counts is a walking and movement tracker built around a simple idea:'
          )}{' '}
          <span className="font-semibold text-primary">
            {t('every minute of movement matters')}
          </span>
          {t(
            '. Log your daily walking minutes, earn XP, and level up over time.'
          )}
        </p>
        <p className="text-sm/relaxed text-muted-foreground">
          {t(
            'No streaks, no punishment for missing a day. Just consistent effort that adds up.'
          )}
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-bold">{t('How XP Works')}</h2>
        <p className="text-sm/relaxed text-muted-foreground">
          {t(
            "Each day you walk, your total minutes determine your daily XP. The tiers are fixed — once you hit a threshold, you earn that tier's XP for the day."
          )}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {[...XP_TIERS].reverse().map((tier) => (
            <div
              key={tier.minimumMinutes}
              className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-sm">
              <span className="text-muted-foreground">
                {tier.minimumMinutes}+ min
              </span>
              <span className="font-semibold">{tier.xp} XP</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground/70">
          {t(
            'Daily cap: 5 XP at 30+ minutes. Multiple logs per day are aggregated.'
          )}
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-bold">{t('Levels')}</h2>
        <p className="text-sm/relaxed text-muted-foreground">
          {t(
            'Earn 100 XP and stay active for at least 4 weeks to unlock the next level. Each level shifts the focus slightly.'
          )}
        </p>
        <div className="flex flex-col gap-3">
          {LEVEL_DEFINITIONS.map((def) => (
            <div
              key={def.level}
              className="flex flex-col gap-1 rounded-lg border border-border bg-card px-4 py-3">
              <h3 className="text-sm font-semibold">Level {def.level}</h3>
              <p className="text-xs text-muted-foreground">
                {def.requirements.map((text) => label(text)).join(' ')}
              </p>
              {def.weeklyXpTarget && (
                <p className="text-xs font-medium text-primary">
                  {t('Weekly target:')} {def.weeklyXpTarget} XP
                </p>
              )}
              <p className="text-xs text-muted-foreground/70">
                {t('Unlocked:')}{' '}
                {def.unlockedAbilities.map((text) => label(text)).join(', ')}
              </p>
            </div>
          ))}
          <p className="text-xs text-muted-foreground/70">
            {t('More levels will be added in the future.')}
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-bold">
          {t('Progression Rules')}
        </h2>
        <ul className="list-inside list-disc space-y-1 text-sm/relaxed text-muted-foreground">
          <li>{t('100 XP required to unlock level-up')}</li>
          <li>{t('Minimum 4 weeks at each level')}</li>
          <li>{t('Both conditions must be met — whichever takes longer')}</li>
          <li>{t('Surplus XP beyond 100 is tracked as OverXP')}</li>
          <li>
            {t(
              "OverXP does not carry over as a head start toward the next level's 100 XP requirement."
            )}
          </li>
        </ul>
      </section>
    </MainWrapper>
  );
}
