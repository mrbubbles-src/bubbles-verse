'use client';

import { useLanguage } from '@bubbles/ui/components/language-provider';
import { HugeiconsIcon, Moon02Icon, SunIcon } from '@bubbles/ui/lib/hugeicons';
import { cn } from '@bubbles/ui/lib/utils';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

import { useTheme } from './use-theme';
import { startVt } from './view-transition';

/**
 * Renders a theme toggle button with view-transition animation support.
 * Uses resolved theme state and updates the app theme on click.
 */
const ThemeToggle = () => {
  const { resolvedTheme, theme, setTheme, isHydrated } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const de = useLanguage() === 'de';
  const buttonLabel = isHydrated
    ? isDark
      ? de
        ? 'Helle Ansicht einschalten'
        : 'Switch to light theme'
      : de
        ? 'Dunkle Ansicht einschalten'
        : 'Switch to dark theme'
    : de
      ? 'Darstellung wechseln'
      : 'Toggle theme';

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              id="theme-toggle"
              variant="ghost"
              size="icon"
              aria-label={buttonLabel}
              className="shadow-none hover:bg-transparent focus:bg-transparent active:bg-transparent active:*:drop-shadow-none dark:hover:bg-transparent dark:focus:bg-transparent dark:active:bg-transparent"
              onClick={(e) => {
                const next =
                  (resolvedTheme ?? theme) === 'dark' ? 'light' : 'dark';
                startVt(() => setTheme(next), e.nativeEvent);
              }}>
              <HugeiconsIcon
                icon={Moon02Icon}
                size={24}
                strokeWidth={2}
                className={cn(
                  'absolute size-6 text-primary drop-shadow-xs drop-shadow-secondary transition-[scale,rotate,opacity] duration-300 ease-in-out motion-reduce:transition-none',
                  isHydrated && isDark
                    ? 'scale-100 rotate-0 opacity-100'
                    : 'scale-0 -rotate-90 opacity-0'
                )}
                aria-hidden="true"
              />
              <HugeiconsIcon
                icon={SunIcon}
                size={24}
                strokeWidth={2}
                className={cn(
                  'absolute size-6 text-secondary drop-shadow-xs drop-shadow-primary transition-[scale,rotate,opacity] duration-300 ease-in-out motion-reduce:transition-none',
                  isHydrated && !isDark
                    ? 'scale-100 rotate-0 opacity-100'
                    : 'scale-0 rotate-90 opacity-0'
                )}
                aria-hidden="true"
              />
              <span className="sr-only">{buttonLabel}</span>
            </Button>
          }
        />
        <TooltipContent side="right">
          <span className="text-lg font-bold">{buttonLabel}</span>
        </TooltipContent>
      </Tooltip>
    </>
  );
};

export default ThemeToggle;
