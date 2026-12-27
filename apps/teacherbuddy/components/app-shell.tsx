'use client';

import { guidesByLanguage } from '@/lib/page-info';
import { getTeacherBuddyBreadcrumbs, localizedSidebar } from '@/lib/sidebar';

import { usePathname } from 'next/navigation';

import { ThemeToggle } from '@bubbles/theme';
import { AppSwitcher } from '@bubbles/ui/components/app-switcher';
import { BubblesAppHeader } from '@bubbles/ui/components/bubbles-app-header';
import { BubblesSidebarLayout } from '@bubbles/ui/components/bubbles-sidebar-layout';
import { LanguageSwitch } from '@bubbles/ui/components/language';
import { withoutLanguage } from '@bubbles/ui/lib/languages';
import { Separator } from '@bubbles/ui/shadcn/separator';

import { useCopy } from '@/i18n/client';
import QuizTimerCard from './play/quiz-timer-card';
import PageInfoDialog from './utility/page-info-dialog';

/**
 * Global app shell that renders the sidebar, header, and page content.
 * Composes the shared sidebar layout with a TeacherBuddy-specific injected
 * header so page metadata, help actions, and timer controls stay app-local.
 * Provide `defaultSidebarOpen` from server cookie state so refreshes preserve sidebar preference.
 */
export default function AppShell({
  defaultSidebarOpen,
  children,
  footer,
}: {
  defaultSidebarOpen: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { language, label, href } = useCopy();

  const pathname = withoutLanguage(usePathname());
  const pages = guidesByLanguage[language];
  const breadcrumbs = getTeacherBuddyBreadcrumbs(pathname).map((crumb) => ({
    ...crumb,
    label: label(crumb.label),
    ...(crumb.href ? { href: href(crumb.href) } : {}),
  }));

  return (
    <BubblesSidebarLayout
      sidebarData={localizedSidebar[language]}
      defaultOpen={defaultSidebarOpen}
      header={
        <BubblesAppHeader
          breadcrumbs={breadcrumbs}
          classNames={{ inner: 'px-2 sm:px-6 lg:px-8' }}
          mobileTopActions={
            <>
              <LanguageSwitch />
              <ThemeToggle />
              <AppSwitcher current="teacherbuddy" />
            </>
          }
          actions={
            <div className="flex w-full items-center justify-center gap-2 md:w-auto md:gap-5">
              <PageInfoDialog currentPath={pathname} pages={pages} />
              <div className="flex min-w-0 justify-center md:w-auto md:justify-start">
                <QuizTimerCard />
              </div>
              <div className="hidden items-center gap-2 @3xl/toolbar:flex">
                <Separator
                  orientation="vertical"
                  className="data-vertical:h-8"
                />
                <LanguageSwitch />
                <ThemeToggle />
                <AppSwitcher current="teacherbuddy" />
              </div>
            </div>
          }
        />
      }>
      <main className="bubbles-frame flex-1 py-(--page-start)">{children}</main>
      {footer ?? null}
    </BubblesSidebarLayout>
  );
}
