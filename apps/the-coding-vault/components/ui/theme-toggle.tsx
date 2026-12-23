'use client';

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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" size="icon" className="mr-1" />}>
        <HugeiconsIcon
          icon={SunIcon}
          strokeWidth={2}
          className="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 motion-safe:transition-transform dark:scale-0 dark:-rotate-90"
        />
        <HugeiconsIcon
          icon={Moon02Icon}
          strokeWidth={2}
          className="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 motion-safe:transition-transform dark:scale-100 dark:rotate-0"
        />
        <span className="sr-only">{t('Design wechseln')}</span>
      </DropdownMenuTrigger>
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
