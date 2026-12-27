'use client';

import type { DashboardHomeQuickAction } from '@/lib/dashboard/home';

import Link from 'next/link';

import {
  ChartColumnIcon,
  Copy01Icon,
  FavouriteIcon,
  File01Icon,
  Files02Icon,
  Folder01Icon,
  HugeiconsIcon,
  Notebook01Icon,
  PencilEdit01Icon,
  TagsIcon,
  User02Icon,
  UserGroupIcon,
} from '@bubbles/ui/lib/hugeicons';

import { useCopy } from '@/i18n/client';

const icons: Record<string, typeof Folder01Icon> = {
  '/website/texts': File01Icon,
  '/website/project-texts': Folder01Icon,
  '/website/mascots': FavouriteIcon,
  '/website/career': Notebook01Icon,
  '/vault/entries/new': PencilEdit01Icon,
  '/vault/entries': Files02Icon,
  '/vault/drafts': Copy01Icon,
  '/vault/categories': TagsIcon,
  '/account': UserGroupIcon,
  '/ai-usage': ChartColumnIcon,
  '/profile': User02Icon,
};

export function QuickActions({
  actions,
  compact = false,
}: {
  actions: DashboardHomeQuickAction[];
  compact?: boolean;
}) {
  const { href, label } = useCopy();
  return (
    <ul
      className={
        compact ? 'flex flex-wrap gap-x-4 gap-y-1' : 'dashboard-action-strip'
      }>
      {actions.map((action) => (
        <li key={action.href} className="min-w-0">
          <Link
            href={href(action.href)}
            className={
              compact
                ? 'inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:text-primary focus-visible:outline-ring'
                : 'dashboard-action-tile group'
            }>
            <HugeiconsIcon
              aria-hidden
              icon={icons[action.href] ?? File01Icon}
              strokeWidth={2}
              className={
                compact
                  ? 'size-4 shrink-0 text-primary'
                  : 'size-5 shrink-0 text-primary motion-safe:transition-transform motion-safe:group-hover:scale-105'
              }
            />
            <span className={compact ? '' : 'font-semibold'}>
              {label(action.label)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
