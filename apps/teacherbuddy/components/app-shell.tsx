'use client';

import { guidesByLanguage } from '@/lib/page-info';
import { getTeacherBuddyBreadcrumbs, localizedSidebar } from '@/lib/sidebar';

import { usePathname } from 'next/navigation';

import { ThemeToggle } from '@bubbles/theme';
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
  const currentPage = pages.find((page) => page.path === pathname);
  const meta = currentPage ?? {
    title: 'TeacherBuddy',
    description: '',
  };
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
          subtitle={meta.description}
          subtitleAction={
            <PageInfoDialog currentPath={pathname} pages={pages} />
          }
          mobileTopActions={
            <>
              <Separator orientation="vertical" />
              <LanguageSwitch />
              <ThemeToggle />
            </>
          }
          actions={
            <div className="flex w-full justify-center md:w-auto md:items-center md:gap-5">
              <div className="flex w-full justify-center md:w-auto md:justify-start">
                <QuizTimerCard />
              </div>
              <div className="hidden md:flex md:items-center md:gap-5">
                <Separator
                  orientation="vertical"
                  className="data-vertical:h-8"
                />
                <LanguageSwitch />
                <ThemeToggle />
              </div>
            </div>
          }
        />
      }>
      <main className="container mx-auto h-dvh flex-1 px-4 py-6 md:px-6 lg:px-8">
        {children}
      </main>
      {footer ?? null}
    </BubblesSidebarLayout>
  );
}
