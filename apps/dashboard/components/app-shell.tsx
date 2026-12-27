'use client';

import type { DashboardAccessRole } from '@/lib/account/dashboard-access.shared';
import type {
  BubblesSidebarSection,
  BubblesSidebarUser,
} from '@bubbles/ui/lib/bubbles-sidebar';

import { canManageDashboardVault } from '@/lib/account/dashboard-access.shared';
import { getDashboardPageInfoByPath } from '@/lib/page-meta';
import {
  getDashboardBreadcrumbs,
  getDashboardSidebarData,
} from '@/lib/sidebar';

import { usePathname, useSearchParams } from 'next/navigation';

import { Footer } from '@bubbles/footer';
import { ThemeToggle } from '@bubbles/theme';
import { AppSwitcher } from '@bubbles/ui/components/app-switcher';
import { BubblesAppHeader } from '@bubbles/ui/components/bubbles-app-header';
import { BubblesSidebarLayout } from '@bubbles/ui/components/bubbles-sidebar-layout';
import { LanguageSwitch } from '@bubbles/ui/components/language';
import { withoutLanguage } from '@bubbles/ui/lib/languages';
import { Separator } from '@bubbles/ui/shadcn/separator';
import { SidebarTrigger } from '@bubbles/ui/shadcn/sidebar';

import { DashboardSearch } from '@/components/home/dashboard-search';
import {
  DraftOwner,
  useLocalDrafts,
} from '@/components/vault/entries/draft-context';
import { useCopy } from '@/i18n/client';

function DashboardHomeHeader({
  sections,
}: {
  sections: BubblesSidebarSection[];
}) {
  return (
    <header className="sticky top-0 z-30 shrink-0 bg-background/85 backdrop-blur-sm">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 px-2 py-3 sm:gap-3 sm:px-6 lg:px-8">
        <SidebarTrigger
          size="icon"
          className="-ml-1 size-11 rounded-xs [&>svg]:size-6"
        />
        <DashboardSearch sections={sections} />
        <div className="flex items-center gap-1 md:gap-3">
          <LanguageSwitch />
          <ThemeToggle />
          <AppSwitcher current="dashboard" />
        </div>
      </div>
    </header>
  );
}

type AppShellProps = {
  draftOwner: string;
  showUsage?: boolean;
  role: DashboardAccessRole;
  children: React.ReactNode;
  user: BubblesSidebarUser;
};

/**
 * Renders the authenticated dashboard shell with sidebar, header, and footer.
 *
 * Use this for all private dashboard routes so navigation, account actions,
 * and the top-level editorial framing stay consistent across app sections.
 */
export default function AppShell({ draftOwner, ...props }: AppShellProps) {
  return (
    <DraftOwner value={draftOwner}>
      <Shell {...props} />
    </DraftOwner>
  );
}

function Shell({
  children,
  role,
  showUsage = false,
  user,
}: Omit<AppShellProps, 'draftOwner'>) {
  const { language, label, href } = useCopy();
  const pathname = withoutLanguage(usePathname());
  const canManageVault = canManageDashboardVault(role);
  const drafts = useLocalDrafts(canManageVault);
  const params = useSearchParams();
  const token = params.get('draft');
  const categoryId =
    pathname === '/vault/entries/new' ? params.get('categoryId') : null;
  const pageInfo = getDashboardPageInfoByPath(pathname);
  const breadcrumbs = getDashboardBreadcrumbs(pathname).map((item) => ({
    ...item,
    label: label(item.label),
    ...(item.href ? { href: href(item.href) } : {}),
  }));
  const isDashboardHome = pathname === '/';
  const languageQuery =
    pathname.startsWith('/vault/') && (token || categoryId)
      ? {
          ...(token ? { draft: token } : {}),
          ...(categoryId ? { categoryId } : {}),
        }
      : undefined;
  const sidebarData = getDashboardSidebarData(
    role,
    drafts?.items,
    showUsage,
    language,
    token ? `${pathname}?draft=${token}` : pathname
  );

  return (
    <BubblesSidebarLayout
      sidebarData={sidebarData}
      user={user}
      classNames={{
        root: 'dashboard-shell-root',
        sidebar:
          'border-sidebar-border/50 bg-sidebar/95 shadow-xl shadow-black/5 dark:shadow-black/20 [&_[data-sidebar=separator]]:hidden',
        sidebarHeader:
          'px-2 pt-3 group-data-[collapsible=icon]:px-1 group-data-[collapsible=icon]:[&_[data-slot=sidebar-menu-button]]:mx-auto group-data-[collapsible=icon]:[&_[data-slot=sidebar-menu-button]]:size-10',
        sidebarContent:
          'px-0 group-data-[collapsible=icon]:px-1 group-data-[collapsible=icon]:[&_[data-slot=sidebar-group]]:px-0 group-data-[collapsible=icon]:[&_[data-slot=sidebar-menu]]:items-center group-data-[collapsible=icon]:[&_[data-slot=sidebar-menu-button]]:mx-auto group-data-[collapsible=icon]:[&_[data-slot=sidebar-menu-button]]:size-10',
        sidebarFooter:
          'px-2 pb-3 group-data-[collapsible=icon]:px-1 group-data-[collapsible=icon]:[&_[data-slot=sidebar-menu]]:items-center group-data-[collapsible=icon]:[&_[data-slot=sidebar-menu-button]]:mx-auto group-data-[collapsible=icon]:[&_[data-slot=sidebar-menu-button]]:size-10 group-data-[collapsible=icon]:[&_[data-slot=avatar]]:size-8',
        sidebarInset: 'dashboard-shell-inset',
        content: 'dashboard-shell-content',
      }}
      header={
        isDashboardHome && canManageVault ? (
          <DashboardHomeHeader sections={sidebarData.sections} />
        ) : (
          <BubblesAppHeader
            breadcrumbs={breadcrumbs}
            classNames={{
              root: 'bg-background/85',
              inner: 'px-2 py-3 sm:px-6 lg:px-8',
              actions: 'hidden @3xl/toolbar:flex',
            }}
            mobileTopActions={
              <>
                <LanguageSwitch query={languageQuery} />
                <ThemeToggle />
                <AppSwitcher current="dashboard" />
              </>
            }
            actions={
              <div className="hidden items-center gap-2 @3xl/toolbar:flex">
                <Separator
                  orientation="vertical"
                  className="data-vertical:h-8"
                />
                <LanguageSwitch query={languageQuery} />
                <ThemeToggle />
                <AppSwitcher current="dashboard" />
              </div>
            }
          />
        )
      }>
      <div className="flex min-h-dvh flex-1 flex-col">
        <main className="dashboard-main" aria-label={label(pageInfo.title)}>
          {children}
        </main>
        <Footer app="dashboard" language={language} />
      </div>
    </BubblesSidebarLayout>
  );
}
