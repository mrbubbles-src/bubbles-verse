'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Button } from '@bubbles/ui/components/shadcn/button';
import {
  Add01Icon,
  Home01Icon,
  HugeiconsIcon,
  Notebook01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { cn } from '@bubbles/ui/lib/utils';

import { useUiStore } from '@/hooks/use-ui-store';
import { useCopy } from '@/i18n/client';

/**
 * Bottom navigation: Dashboard, Log (+), History.
 * The center "+" is a floating action button that triggers the log entry sheet.
 */
export function BottomNav() {
  const { t, href } = useCopy();

  const pathname = usePathname();
  const setLogSheetOpen = useUiStore((s) => s.setLogSheetOpen);

  return (
    <nav
      aria-label={t('Main navigation')}
      className="sticky bottom-0 mx-auto w-full max-w-md border-t border-border bg-background">
      <div className="mx-auto flex max-w-md items-center justify-around py-2">
        <Button
          variant="link"
          size="icon"
          aria-label={t('Dashboard')}
          className={cn(
            'w-22 no-underline!',
            pathname === href() ? 'text-primary' : 'text-muted-foreground',
            'my-2'
          )}
          nativeButton={false}
          render={
            <Link
              href={href()}
              className="flex flex-col items-center gap-1 text-xs font-medium">
              <HugeiconsIcon icon={Home01Icon} className="size-5" />
              <span>{t('Dashboard')}</span>
            </Link>
          }
        />

        <Button
          variant="default"
          size="icon"
          onClick={() => setLogSheetOpen(true)}
          className="-mt-7 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg active:scale-95 motion-safe:transition-transform"
          aria-label={t('Log activity')}
          nativeButton={false}
          render={<HugeiconsIcon icon={Add01Icon} />}
        />

        <Button
          variant="link"
          size="icon"
          aria-label={t('History')}
          className={cn(
            'no-underline!',
            pathname === href('/history')
              ? 'text-primary'
              : 'text-muted-foreground',
            'my-2'
          )}
          nativeButton={false}
          render={
            <Link
              href={href('/history')}
              className="flex flex-col items-center gap-1 text-xs font-medium text-muted-foreground">
              <HugeiconsIcon icon={Notebook01Icon} className="size-5" />
              <span>{t('History')}</span>
            </Link>
          }
        />
      </div>
    </nav>
  );
}
