'use client';

import type { ReactElement } from 'react';

import type { Language } from '../lib/languages';
import { Tooltip, TooltipContent, TooltipTrigger } from './shadcn/tooltip';

/** Keep the actual link or button as the single focusable trigger. */
export function SwitchHint({
  children,
  label,
  language,
  disabled = false,
}: {
  children: ReactElement;
  label: string;
  language?: Language;
  disabled?: boolean;
}) {
  return (
    <Tooltip disabled={disabled}>
      <TooltipTrigger delay={520} render={children} />
      <TooltipContent
        className="switch-hint"
        side="bottom"
        sideOffset={10}
        lang={language}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
