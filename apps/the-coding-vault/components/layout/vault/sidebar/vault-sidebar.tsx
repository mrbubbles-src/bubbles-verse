import { iconMap } from '@/lib/icon-map';

import Link from 'next/link';

import { ArrowLeft01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@bubbles/ui/shadcn/collapsible';
import {
  Sidebar,
  SidebarContent,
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

import { VaultBrand } from '@/components/layout/general/vault-brand';
import VaultSidebarEntryLink from '@/components/layout/vault/sidebar/vault-sidebar-entry-link';
import { getCopy } from '@/i18n/server';
import { ICategories } from '@/types/types';
import { SidebarIconTrigger } from './sidebar-icon-trigger';
import VaultSidebarFooter from './vault-sidebar-footer';

const VaultSidebar = async ({
  categories,
}: {
  categories: Array<ICategories>;
}) => {
  const { t, href } = await getCopy();

  return (
    <Sidebar collapsible="icon" variant="floating">
      {/* ? Header Start */}
      <SidebarHeader className="py-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip={t('Zurück zum Vault-Eingang')}
              className="h-auto min-h-8 py-1"
              render={
                <Link
                  href={{ pathname: href() }}
                  prefetch={false}
                  aria-label={t('Zurück zum Vault-Eingang')}
                  className="cursor-pointer"
                />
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
        {/* ? Group Start */}
        {categories &&
          categories
            .filter(
              (category) =>
                category.vaultEntries && category.vaultEntries.length > 0
            )
            .map((category) => (
              <Collapsible key={category.name} className="group/collapsible">
                <SidebarGroup>
                  <div className="flex items-center gap-2">
                    <SidebarIconTrigger
                      categoryName={category.name}
                      iconToUse={iconMap[category.iconKey]}
                    />
                    <SidebarGroupLabel
                      render={
                        <CollapsibleTrigger className="flex flex-1 cursor-pointer place-items-center items-center gap-2 text-lg font-semibold transition-colors group-data-open/collapsible:text-primary" />
                      }>
                      <span className="text-lg font-semibold">
                        {category.name}
                      </span>
                      <aside className="flex items-center justify-end">
                        <SidebarMenuBadge className="text-sm">
                          (
                          {category?.vaultEntries?.filter(
                            (entry) => entry.published
                          ).length || 0}
                          )
                          <HugeiconsIcon
                            icon={ArrowLeft01Icon}
                            strokeWidth={2}
                            className="mr-2 ml-auto transition-transform duration-500 group-data-open/collapsible:-rotate-z-90 motion-reduce:transition-none"
                          />
                        </SidebarMenuBadge>
                      </aside>
                    </SidebarGroupLabel>
                  </div>
                  <CollapsibleContent className="h-[var(--collapsible-panel-height)] overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
                    <SidebarGroupContent>
                      <SidebarMenuSub>
                        <SidebarMenuSubItem
                          className="flex flex-col gap-1.5"
                          key={category.name}>
                          {category.vaultEntries &&
                            category.vaultEntries.map(
                              (entry) =>
                                entry.published && (
                                  <VaultSidebarEntryLink
                                    key={entry.slug}
                                    slug={entry.slug}
                                    title={entry.title}
                                  />
                                )
                            )}
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </SidebarGroupContent>
                  </CollapsibleContent>
                </SidebarGroup>
              </Collapsible>
            ))}
        {/* ? Group End */}
      </SidebarContent>
      {/* ? Content End */}
      <SidebarSeparator />
      {/* ? Footer Start */}
      <VaultSidebarFooter />
      {/* ? Footer End */}
    </Sidebar>
  );
};

export default VaultSidebar;
