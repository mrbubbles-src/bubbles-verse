'use client';

import { LEVEL_DEFINITIONS } from '@/lib/levels';

import { ArrowDown01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@bubbles/ui/shadcn/collapsible';

import { useLevelStore } from '@/hooks/use-level-store';
import { useCopy } from '@/i18n/client';

/**
 * Displays the requirements and unlocked abilities for the user's current level.
 * Reads level definitions from the static `LEVEL_DEFINITIONS` array.
 */
export function LevelRequirements() {
  const { t, label } = useCopy();

  const level = useLevelStore((s) => s.levelState.level);
  const definition = LEVEL_DEFINITIONS.find((d) => d.level === level);

  if (!definition) {
    return null;
  }

  return (
    <Collapsible className="w-full text-sm">
      <CollapsibleTrigger className="group flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xs px-2 font-medium text-foreground hover:text-primary">
        {t('Level details')}
        <HugeiconsIcon
          aria-hidden
          icon={ArrowDown01Icon}
          className="size-4 group-aria-expanded:rotate-180 motion-safe:transition-transform"
        />
      </CollapsibleTrigger>
      <CollapsibleContent keepMounted className="space-y-3 pt-1">
        <div>
          <p className="font-medium text-foreground">{t('Requirements')}</p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {definition.requirements.map((req) => (
              <li key={req}>{label(req)}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-medium text-foreground">{t('Unlocked')}</p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {definition.unlockedAbilities.map((ability) => (
              <li key={ability}>{label(ability)}</li>
            ))}
          </ul>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
