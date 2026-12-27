'use client';

import { useLanguage } from '@bubbles/ui/components/language-provider';
import { SwitchHint } from '@bubbles/ui/components/switch-hint';
import { HugeiconsIcon, Moon02Icon, SunIcon } from '@bubbles/ui/lib/hugeicons';
import { cn } from '@bubbles/ui/lib/utils';
import { Button } from '@bubbles/ui/shadcn/button';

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
    <SwitchHint label={buttonLabel}>
      <Button
        variant="ghost"
        size="icon"
        data-switch="theme"
        aria-label={buttonLabel}
        className="size-9"
        onClick={(e) => {
          const next = (resolvedTheme ?? theme) === 'dark' ? 'light' : 'dark';
          startVt(() => setTheme(next), e.nativeEvent);
        }}>
        <HugeiconsIcon
          icon={SunIcon}
          size={24}
          strokeWidth={2}
          className={cn(
            'absolute size-6 transition-[scale,rotate,opacity] duration-300 ease-in-out motion-reduce:transition-none',
            isHydrated && isDark
              ? 'scale-100 rotate-0 opacity-100'
              : 'scale-0 -rotate-90 opacity-0'
          )}
          aria-hidden="true"
        />
        <HugeiconsIcon
          icon={Moon02Icon}
          size={24}
          strokeWidth={2}
          className={cn(
            'absolute size-6 transition-[scale,rotate,opacity] duration-300 ease-in-out motion-reduce:transition-none',
            isHydrated && !isDark
              ? 'scale-100 rotate-0 opacity-100'
              : 'scale-0 rotate-90 opacity-0'
          )}
          aria-hidden="true"
        />
      </Button>
    </SwitchHint>
  );
};

export default ThemeToggle;
