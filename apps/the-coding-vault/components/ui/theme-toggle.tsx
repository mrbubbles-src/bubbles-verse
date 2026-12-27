'use client';

import { useState } from 'react';

import { SwitchHint } from '@bubbles/ui/components/switch-hint';
import { HugeiconsIcon, Moon02Icon, SunIcon } from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@bubbles/ui/shadcn/dropdown-menu';
import { useTheme } from 'next-themes';

import { useCopy } from '@/i18n/client';

export function ThemeToggle() {
  const { t } = useCopy();

  const { setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const label = t('Design wechseln');

  return (
    <DropdownMenu onOpenChange={setOpen}>
      <SwitchHint label={label} disabled={open}>
        <DropdownMenuTrigger
          data-switch="theme"
          aria-label={label}
          render={<Button variant="ghost" size="icon" className="size-9" />}>
          <HugeiconsIcon
            aria-hidden
            icon={Moon02Icon}
            strokeWidth={2}
            className="size-6 scale-100 rotate-0 motion-safe:transition-transform dark:scale-0 dark:-rotate-90"
          />
          <HugeiconsIcon
            aria-hidden
            icon={SunIcon}
            strokeWidth={2}
            className="absolute size-6 scale-0 rotate-90 motion-safe:transition-transform dark:scale-100 dark:rotate-0"
          />
        </DropdownMenuTrigger>
      </SwitchHint>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          className="cursor-pointer"
          onClick={() => setTheme('light')}>
          {t('Hell')}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="cursor-pointer"
          onClick={() => setTheme('dark')}>
          {t('Dunkel')}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="cursor-pointer"
          onClick={() => setTheme('system')}>
          {t('System')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
