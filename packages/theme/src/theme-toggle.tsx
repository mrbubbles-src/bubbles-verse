'use client';

import type { MouseEvent } from 'react';

import { useLanguage } from '@bubbles/ui/components/language-provider';
import { SwitchHint } from '@bubbles/ui/components/switch-hint';
import { HugeiconsIcon, Moon02Icon, SunIcon } from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import { flushSync } from 'react-dom';

import { useTheme } from './use-theme';
import { startVt } from './view-transition';

type Props = {
  language?: 'de' | 'en';
  labels?: { light: string; dark: string; theme: string };
};

/** Use the document palette even before hydration. */
function ThemeIcon() {
  return (
    <>
      <HugeiconsIcon
        icon={SunIcon}
        strokeWidth={2}
        className="hidden size-6 dark:block"
        aria-hidden
      />
      <HugeiconsIcon
        icon={Moon02Icon}
        strokeWidth={2}
        className="size-6 dark:hidden"
        aria-hidden
      />
    </>
  );
}

/** Always switch from the visible palette, even when it came from the OS. */
export default function ThemeToggle({ labels, language }: Props = {}) {
  const { resolvedTheme, setTheme, isHydrated } = useTheme();
  const current = useLanguage();
  const de = (language ?? current) === 'de';
  const isDark = resolvedTheme === 'dark';
  const copy = labels ?? {
    light: de ? 'Helle Ansicht einschalten' : 'Switch to light theme',
    dark: de ? 'Dunkle Ansicht einschalten' : 'Switch to dark theme',
    theme: de ? 'Darstellung wechseln' : 'Toggle theme',
  };
  const label = !isHydrated ? copy.theme : isDark ? copy.light : copy.dark;

  function change(event: MouseEvent) {
    let origin: { clientX: number; clientY: number } = event.nativeEvent;
    if (!event.detail) {
      const { left, top, width, height } =
        event.currentTarget.getBoundingClientRect();
      origin = { clientX: left + width / 2, clientY: top + height / 2 };
    }
    // Commit next-themes before the browser captures the second frame.
    startVt(() => flushSync(() => setTheme(isDark ? 'light' : 'dark')), origin);
  }

  return (
    <SwitchHint language={language ?? current} label={label}>
      <Button
        variant="ghost"
        size="icon"
        data-switch="theme"
        className="theme-toggle size-9"
        aria-label={label}
        onClick={change}>
        <ThemeIcon />
      </Button>
    </SwitchHint>
  );
}
