'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Button } from '@bubbles/ui/components/shadcn/button';
import { SwitchHint } from '@bubbles/ui/components/switch-hint';
import { HelpCircleIcon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import { cn } from '@bubbles/ui/lib/utils';

import { useCopy } from '@/i18n/client';

const AboutPageButton = () => {
  const { t, href } = useCopy();

  const label = t('About');
  const pathname = usePathname();
  return (
    <SwitchHint label={label}>
      <Button
        variant="link"
        size="icon"
        nativeButton={false}
        aria-label={label}
        className={cn(
          'size-9 no-underline!',
          pathname === href('/about') ? 'text-primary' : 'text-muted-foreground'
        )}
        render={
          <Link href={href('/about')}>
            <HugeiconsIcon icon={HelpCircleIcon} className="size-6" />
          </Link>
        }
      />
    </SwitchHint>
  );
};

export default AboutPageButton;
