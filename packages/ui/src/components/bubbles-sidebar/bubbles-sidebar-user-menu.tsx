'use client';

import type { BubblesSidebarUser } from '@bubbles/ui/lib/bubbles-sidebar';
import type { Route } from 'next';

import Link from 'next/link';

import {
  DoorOpenIcon,
  Home01Icon,
  HugeiconsIcon,
  User02Icon,
} from '@bubbles/ui/lib/hugeicons';
import { Avatar, AvatarFallback, AvatarImage } from '@bubbles/ui/shadcn/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@bubbles/ui/shadcn/dropdown-menu';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@bubbles/ui/shadcn/sidebar';

import { useLanguage } from '../language-provider';

type BubblesSidebarUserMenuProps = {
  user: BubblesSidebarUser;
};

function getUserInitials(name: string): string {
  const segments = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);

  if (!segments.length) {
    return 'BU';
  }

  return segments.map((segment) => segment[0]?.toUpperCase() ?? '').join('');
}

/**
 * Renders the optional authenticated footer menu for the shared sidebar layout.
 */
export function BubblesSidebarUserMenu({ user }: BubblesSidebarUserMenuProps) {
  const language = useLanguage('de');
  const { isMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                tooltip={user.name}
                className="aria-expanded:bg-sidebar-accent aria-expanded:text-sidebar-accent-foreground"
              />
            }>
            <Avatar>
              <AvatarImage src={user.avatarSrc} alt={user.name} />
              <AvatarFallback>{getUserInitials(user.name)}</AvatarFallback>
            </Avatar>
            <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile ? 'bottom' : 'right'}
            align="end"
            sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-2 py-1.5 text-left text-sm">
                  <Avatar>
                    <AvatarImage src={user.avatarSrc} alt={user.name} />
                    <AvatarFallback>
                      {getUserInitials(user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                    <span className="font-medium wrap-anywhere">
                      {user.name}
                    </span>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem className="p-0">
                <Link
                  href={user.dashboardHref as Route}
                  className="flex w-full items-center gap-2 px-2 py-1 text-inherit">
                  <HugeiconsIcon icon={Home01Icon} strokeWidth={2} />
                  <span>Dashboard</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem className="p-0">
                <Link
                  href={user.settingsHref as Route}
                  className="flex w-full items-center gap-2 px-2 py-1 text-inherit">
                  <HugeiconsIcon icon={User02Icon} strokeWidth={2} />
                  <span>
                    {language === 'en'
                      ? 'Edit author profile'
                      : 'Autorenprofil bearbeiten'}
                  </span>
                </Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {user.logoutMethod === 'post' ? (
                <form action={user.logoutHref} method="post">
                  {user.afterLogoutHref && (
                    <input
                      type="hidden"
                      name="next"
                      value={user.afterLogoutHref}
                    />
                  )}
                  <DropdownMenuItem
                    variant="destructive"
                    className="w-full cursor-pointer py-1"
                    nativeButton
                    closeOnClick={false}
                    render={<button type="submit" />}>
                    <HugeiconsIcon icon={DoorOpenIcon} strokeWidth={2} />
                    <span>{language === 'de' ? 'Abmelden' : 'Sign out'}</span>
                  </DropdownMenuItem>
                </form>
              ) : (
                <DropdownMenuItem
                  variant="destructive"
                  className="w-full py-1"
                  render={
                    <a href={user.logoutHref}>
                      <HugeiconsIcon icon={DoorOpenIcon} strokeWidth={2} />
                      <span>{language === 'de' ? 'Abmelden' : 'Sign out'}</span>
                    </a>
                  }
                />
              )}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
