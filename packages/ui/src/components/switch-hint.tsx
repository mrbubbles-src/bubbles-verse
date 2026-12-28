'use client';

import type { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip';
import type { ReactElement } from 'react';

import { useLayoutEffect, useRef } from 'react';

import type { Language } from '../lib/languages';
import { useLanguageTransition } from './language-provider';
import { Tooltip, TooltipContent, TooltipTrigger } from './shadcn/tooltip';

/** Keep the actual link or button as the single focusable trigger. */
export function SwitchHint({
  children,
  label,
  language,
  disabled: disabledProp = false,
}: {
  children: ReactElement;
  label: string;
  language?: Language;
  disabled?: boolean;
}) {
  const actions = useRef<TooltipPrimitive.Root.Actions>(null);
  const [changingLanguage] = useLanguageTransition();
  const disabled = disabledProp || changingLanguage;
  // Finish dismissal before a menu or language transition takes over.
  // A deferred popup unmount would interrupt the browser's page snapshots.
  useLayoutEffect(() => {
    if (disabled) actions.current?.unmount();
  }, [disabled]);

  return (
    <Tooltip disabled={disabled} actionsRef={actions}>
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
