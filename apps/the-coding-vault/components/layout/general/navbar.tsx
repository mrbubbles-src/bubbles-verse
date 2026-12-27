'use client';

import type { BubblesBreadcrumb } from '@bubbles/ui/lib/bubbles-sidebar';

import { usePathname } from 'next/navigation';

import { AppSwitcher } from '@bubbles/ui/components/app-switcher';
import { BubblesAppHeader } from '@bubbles/ui/components/bubbles-app-header';
import { LanguageSwitch } from '@bubbles/ui/components/language';

import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useCopy } from '@/i18n/client';

export default function Navbar() {
  const { t, href } = useCopy();
  const path = usePathname();
  const library = href('/vault');
  const breadcrumbs: BubblesBreadcrumb[] = [
    { label: 'The Coding Vault', href: href() },
  ];
  if (path === library || path.startsWith(library + '/')) {
    breadcrumbs.push({ label: t('Alle Beiträge'), href: library });
  }
  if (path.startsWith(library + '/')) {
    breadcrumbs.push({ label: t('Beitrag'), href: path });
  }
  if (path.startsWith(href('/admin/'))) {
    breadcrumbs.push({
      label: t('Verwaltung'),
      href: href('/admin/dashboard'),
    });
  }

  return (
    <BubblesAppHeader
      breadcrumbs={breadcrumbs}
      classNames={{
        inner:
          'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 px-2 sm:px-6 lg:px-8',
        actions: 'items-center gap-1 sm:gap-2',
      }}
      actions={
        <>
          <LanguageSwitch />
          <ThemeToggle />
          <AppSwitcher current="the-coding-vault" />
        </>
      }
    />
  );
}
