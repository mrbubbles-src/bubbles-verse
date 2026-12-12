import { VaultBrand } from '@/components/layout/general/vault-brand';
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  BookOpen01Icon,
  HugeiconsIcon,
  Notebook01Icon,
  User02Icon,
  UserGroupIcon,
} from '@bubbles/ui/lib/hugeicons';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarSeparator,
} from '@bubbles/ui/shadcn/sidebar';
import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@bubbles/ui/shadcn/dropdown-menu';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@bubbles/ui/shadcn/collapsible';
import { LogoutButton } from '@/components/ui/user-logout';
import { getCurrentUser } from '@/lib/auth';
import {
  canDeleteEntry,
  canManageUsers,
  canSubmitEntry,
  canViewEntries,
} from '@/lib/roles';
import { Route } from 'next';

const AdminSidebar = async () => {
  const result = await getCurrentUser();
  if ('error' in result) return null;
  const loggedInUser = result.user;

  return (
    <Sidebar collapsible="icon" variant="floating">
      {/* ? Header Start */}
      <SidebarHeader className="py-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="h-auto min-h-8 py-1"
              render={
                <Link href={'/admin/dashboard' as Route} prefetch={false} />
              }>
              <VaultBrand />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      {/* ? Header End */}
      <SidebarSeparator />
      {/* ? Content Start */}
      <SidebarContent>
        {/* ? Group 1 Start */}
        <Collapsible className="group/collapsible">
          <SidebarGroup>
            <div className="flex items-center gap-2">
              <HugeiconsIcon
                icon={BookOpen01Icon}
                strokeWidth={2}
                className="ml-[0.4rem] h-5 w-5 shrink-0"
              />
              <SidebarGroupLabel
                render={
                  <CollapsibleTrigger className="group-data-open/collapsible:text-primary flex flex-1 cursor-pointer place-items-center items-center gap-2 text-lg font-semibold transition-colors" />
                }>
                <span className="text-lg font-semibold">Vault Entries</span>
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  strokeWidth={2}
                  className="mr-2 ml-auto transition-transform motion-reduce:transition-none duration-500 group-data-open/collapsible:-rotate-z-90"
                />
              </SidebarGroupLabel>
            </div>
            <CollapsibleContent className="overflow-hidden h-[var(--collapsible-panel-height)] transition-[height] duration-200 ease-out data-starting-style:h-0 data-ending-style:h-0 motion-reduce:transition-none">
              {loggedInUser && canViewEntries(loggedInUser.role) && (
                <>
                  <SidebarGroupContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuButton
                          className="transition-opacity motion-reduce:transition-none duration-200 ease-in-out group-data-open/collapsible:opacity-100"
                          render={
                            <Link
                              href={'/admin/dashboard/entries/all' as Route}
                              prefetch={false}
                            />
                          }>
                          <span>All Entries</span>
                        </SidebarMenuButton>
                        <SidebarMenuBadge className="text-sm">
                          (3)
                        </SidebarMenuBadge>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </SidebarGroupContent>
                  <SidebarGroupContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuButton
                          render={
                            <Link
                              href={'/admin/dashboard/entries/published' as Route}
                              prefetch={false}
                            />
                          }>
                          <span>Published Entries</span>
                        </SidebarMenuButton>
                        <SidebarMenuBadge className="text-sm">
                          (3)
                        </SidebarMenuBadge>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </SidebarGroupContent>
                  <SidebarGroupContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuButton
                          render={
                            <Link
                              href={
                                '/admin/dashboard/entries/unpublished' as Route
                              }
                              prefetch={false}
                            />
                          }>
                          <span>Unpublished Entries</span>
                          <SidebarMenuBadge className="text-sm">
                            (3)
                          </SidebarMenuBadge>
                        </SidebarMenuButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </SidebarGroupContent>
                </>
              )}
              {loggedInUser && canDeleteEntry(loggedInUser.role) && (
                <SidebarGroupContent>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuButton
                        render={
                          <Link
                            href={'/admin/dashboard/entries/delete' as Route}
                            prefetch={false}
                          />
                        }>
                        <span>Delete Entry</span>
                      </SidebarMenuButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </SidebarGroupContent>
              )}
            </CollapsibleContent>
          </SidebarGroup>
        </Collapsible>
        {/* ? Group 1 End */}
        {/* ? Group 2 Start */}
        {loggedInUser && canSubmitEntry(loggedInUser.role) && (
          <Collapsible className="group/collapsible">
            <SidebarGroup>
              <div className="flex items-center gap-2">
                <HugeiconsIcon
                  icon={Notebook01Icon}
                  strokeWidth={2}
                  className="ml-[0.4rem] h-5 w-5 shrink-0"
                />
                <SidebarGroupLabel
                  render={
                    <CollapsibleTrigger className="flex flex-1 items-center gap-2" />
                  }>
                  <span className="text-lg font-semibold">New Entries</span>
                  <HugeiconsIcon
                    icon={ArrowLeft01Icon}
                    strokeWidth={2}
                    className="mr-2 ml-auto transition-transform motion-reduce:transition-none duration-500 group-data-open/collapsible:-rotate-z-90"
                  />
                </SidebarGroupLabel>
              </div>
              <CollapsibleContent>
                <SidebarGroupContent>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuButton
                        render={
                          <Link
                            href={'/admin/dashboard/entries/submit' as Route}
                            prefetch={false}
                          />
                        }>
                        <span>Submit Entry</span>
                      </SidebarMenuButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </SidebarGroupContent>
              </CollapsibleContent>
            </SidebarGroup>
          </Collapsible>
        )}
        {/* ? Group 2 End */}
        {/* ? Group 3 Start */}
        {loggedInUser && canManageUsers(loggedInUser.role) && (
          <Collapsible className="group/collapsible">
            <SidebarGroup>
              <div className="flex items-center gap-2">
                <HugeiconsIcon
                  icon={UserGroupIcon}
                  strokeWidth={2}
                  className="ml-[0.4rem] h-5 w-5 shrink-0"
                />
                <SidebarGroupLabel
                  render={
                    <CollapsibleTrigger className="flex flex-1 items-center gap-2" />
                  }>
                  <span className="text-lg font-semibold">User Management</span>
                  <HugeiconsIcon
                    icon={ArrowLeft01Icon}
                    strokeWidth={2}
                    className="mr-2 ml-auto transition-transform motion-reduce:transition-none duration-500 group-data-open/collapsible:-rotate-z-90"
                  />
                </SidebarGroupLabel>
              </div>
              <CollapsibleContent>
                <SidebarGroupContent>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuButton
                        render={
                          <Link
                            href={'/admin/dashboard/users/all' as Route}
                            prefetch={false}
                          />
                        }>
                        <span>All Users</span>
                      </SidebarMenuButton>
                      <SidebarMenuBadge className="text-sm">
                        (3)
                      </SidebarMenuBadge>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </SidebarGroupContent>
                <SidebarGroupContent>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuButton
                        render={
                          <Link
                            href={'/admin/dashboard/users/create' as Route}
                            prefetch={false}
                          />
                        }>
                        <span>Create New User</span>
                      </SidebarMenuButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </SidebarGroupContent>
                <SidebarGroupContent>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuButton
                        render={
                          <Link
                            href={'/admin/dashboard/users/delete' as Route}
                            prefetch={false}
                          />
                        }>
                        <span>Delete User</span>
                      </SidebarMenuButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </SidebarGroupContent>
              </CollapsibleContent>
            </SidebarGroup>
          </Collapsible>
        )}
        {/* ? Group 3 End */}
      </SidebarContent>
      {/* ? Content End */}
      <SidebarSeparator />
      {/* ? Footer Start */}
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<SidebarMenuButton className="group" />}>
                <HugeiconsIcon icon={User02Icon} strokeWidth={2} />{' '}
                {loggedInUser.username}
                <HugeiconsIcon
                  icon={ArrowDown01Icon}
                  strokeWidth={2}
                  className="ml-auto transition-transform motion-reduce:transition-none duration-500 ease-in-out group-data-[state=open]:rotate-180"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem>
                  <Link href={'/'} prefetch={false}>
                    Vault
                  </Link>
                </DropdownMenuItem>
                <LogoutButton />
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      {/* ? Footer End */}
    </Sidebar>
  );
};

export default AdminSidebar;
