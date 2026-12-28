'use client';

import type { MouseEvent } from 'react';

import { useState } from 'react';

import { useLanguage } from '@bubbles/ui/components/language-provider';
import { SwitchHint } from '@bubbles/ui/components/switch-hint';
import { HugeiconsIcon, Moon02Icon, SunIcon } from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@bubbles/ui/shadcn/dropdown-menu';
import { flushSync } from 'react-dom';

import type { ThemeProviderValue } from './use-theme';
import { useTheme } from './use-theme';
import { startVt } from './view-transition';

type Props = {
  language?: 'de' | 'en';
  labels?: { light: string; dark: string; theme: string };
  systemMenu?: boolean;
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

/** All apps share the reveal, including explicit system preferences in the Vault. */
export default function ThemeToggle({
  labels,
  systemMenu,
  language,
}: Props = {}) {
  const { resolvedTheme, setTheme, isHydrated } = useTheme();
  const current = useLanguage();
  const de = (language ?? current) === 'de';
  const [open, setOpen] = useState(false);
  const isDark = resolvedTheme === 'dark';
  const copy = labels ?? {
    light: de ? 'Helle Ansicht einschalten' : 'Switch to light theme',
    dark: de ? 'Dunkle Ansicht einschalten' : 'Switch to dark theme',
    theme: de ? 'Darstellung wechseln' : 'Toggle theme',
  };
  const label =
    !isHydrated || systemMenu ? copy.theme : isDark ? copy.light : copy.dark;

  function change(event: MouseEvent, next: ThemeProviderValue['theme']) {
    const { left, top, width, height } =
      event.currentTarget.getBoundingClientRect();
    const origin = event.detail
      ? event.nativeEvent
      : { clientX: left + width / 2, clientY: top + height / 2 };
    // Commit next-themes before the browser captures the second frame.
    startVt(() => flushSync(() => setTheme(next)), origin);
  }

  const button = (
    <Button
      variant="ghost"
      size="icon"
      data-switch="theme"
      className="theme-toggle size-9"
      aria-label={label}
      onClick={
        systemMenu
          ? undefined
          : (event) => change(event, isDark ? 'light' : 'dark')
      }>
      <ThemeIcon />
    </Button>
  );

  if (!systemMenu)
    return (
      <SwitchHint language={language ?? current} label={label}>
        {button}
      </SwitchHint>
    );
  return (
    <DropdownMenu onOpenChange={setOpen}>
      <SwitchHint language={language ?? current} label={label} disabled={open}>
        <DropdownMenuTrigger render={button} />
      </SwitchHint>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={(event) => change(event, 'light')}>
          {de ? 'Hell' : 'Light'}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={(event) => change(event, 'dark')}>
          {de ? 'Dunkel' : 'Dark'}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={(event) => change(event, 'system')}>
          System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
