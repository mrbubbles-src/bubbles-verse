'use client';

import {
  readSidebarUsername,
  subscribeToSidebarSession,
} from '@/lib/sidebar-session';

import { useSyncExternalStore } from 'react';

import Link from 'next/link';

import {
  ArrowDown01Icon,
  HugeiconsIcon,
  User02Icon,
} from '@bubbles/ui/lib/hugeicons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@bubbles/ui/shadcn/dropdown-menu';
import {
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@bubbles/ui/shadcn/sidebar';

import { LogoutButton } from '@/components/ui/user-logout';
import { useCopy } from '@/i18n/client';

/** Keep the static sidebar anonymous until the browser has confirmed the session. */
const VaultSidebarFooter = () => {
  const { t, href } = useCopy();

  const username = useSyncExternalStore(
    subscribeToSidebarSession,
    readSidebarUsername,
    () => null
  );
  if (!username) return null;

  return (
    <SidebarFooter>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<SidebarMenuButton className="group" />}>
              <HugeiconsIcon icon={User02Icon} strokeWidth={2} /> {username}
              <HugeiconsIcon
                icon={ArrowDown01Icon}
                strokeWidth={2}
                className="ml-auto transition-transform duration-500 ease-in-out group-data-[state=open]:rotate-180"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                render={
                  <Link
                    href={{ pathname: href('/admin/dashboard') }}
                    prefetch={false}
                  />
                }>
                {t('Verwaltung')}
              </DropdownMenuItem>
              <LogoutButton />
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
  );
};

export default VaultSidebarFooter;
