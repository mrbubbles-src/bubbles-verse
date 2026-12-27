'use client';

import type {
  BubblesSidebarItem,
  BubblesSidebarSection,
} from '@bubbles/ui/lib/bubbles-sidebar';
import type { Route } from 'next';
import type * as React from 'react';

import { useState } from 'react';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { StagedConfirmDialog } from '@bubbles/ui/components/staged-confirm-dialog';
import { OverflowTooltip } from '@bubbles/ui/components/text-hint';
import {
  bubblesSidebarHasActiveDescendant,
  isBubblesSidebarItemActive,
  isBubblesSidebarItemExpanded,
} from '@bubbles/ui/lib/bubbles-sidebar';
import { ArrowRight01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import { cn } from '@bubbles/ui/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@bubbles/ui/shadcn/alert-dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@bubbles/ui/shadcn/collapsible';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@bubbles/ui/shadcn/sidebar';

type BubblesSidebarNavProps = {
  sections: BubblesSidebarSection[];
};

type BubblesSidebarNavItemProps = {
  item: BubblesSidebarItem;
  depth?: number;
  pathname: string;
};

type BubblesSidebarItemActionButtonProps = {
  action: NonNullable<BubblesSidebarItem['action']>;
  itemHref?: string;
  nested?: boolean;
  pathname: string;
  showOnHover?: boolean;
};

/**
 * Renders one trailing sidebar action, with optional confirmation.
 *
 * @param props - Sidebar action metadata plus current route context.
 * @returns Immediate action button or a dialog-wrapped destructive action.
 */
function BubblesSidebarItemActionButton({
  action,
  itemHref,
  nested = false,
  pathname,
  showOnHover,
}: BubblesSidebarItemActionButtonProps) {
  const router = useRouter();

  const runAction = (): boolean => {
    if (action.onSelect?.() === false) {
      return false;
    }

    if (!action.href) {
      return true;
    }

    if (action.navigateOnItemActiveOnly && pathname !== itemHref) {
      return false;
    }

    router.push(action.href as Route);
    return true;
  };

  const actionButton = nested ? (
    <button
      type="button"
      aria-label={action.ariaLabel}
      data-slot="sidebar-menu-action"
      data-sidebar="menu-action"
      className={cn(
        'absolute top-1/2 right-0 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xs bg-transparent p-0 text-sidebar-foreground ring-sidebar-ring outline-hidden transition-[background-color,color,opacity,transform] duration-150 ease-out hover:bg-transparent hover:text-sidebar-accent-foreground focus-visible:bg-transparent focus-visible:text-sidebar-accent-foreground focus-visible:ring-2',
        'peer-hover/menu-sub-button:text-sidebar-accent-foreground peer-data-active/menu-sub-button:text-sidebar-accent-foreground',
        showOnHover &&
          'group-focus-within/menu-sub-item:opacity-100 group-hover/menu-sub-item:opacity-100 md:opacity-0',
        action.className
      )}
      onClick={action.confirm ? undefined : () => runAction()}>
      <HugeiconsIcon icon={action.icon} className="size-4" strokeWidth={2.25} />
    </button>
  ) : (
    <SidebarMenuAction
      type="button"
      aria-label={action.ariaLabel}
      className={action.className}
      showOnHover={showOnHover}
      onClick={action.confirm ? undefined : () => runAction()}>
      <HugeiconsIcon icon={action.icon} strokeWidth={2.25} />
    </SidebarMenuAction>
  );

  if (!action.confirm) {
    return actionButton;
  }

  return (
    <SidebarActionDialog
      actionButton={actionButton}
      confirm={action.confirm}
      runAction={runAction}
    />
  );
}

/** Adapt one or two confirmation steps to the same guarded sidebar action. */
function SidebarActionDialog({
  actionButton,
  confirm,
  runAction,
}: {
  actionButton: React.ReactElement;
  confirm: NonNullable<
    BubblesSidebarItemActionButtonProps['action']['confirm']
  >;
  runAction: () => boolean;
}) {
  const {
    size = 'sm',
    variant = 'destructive',
    cancelLabel = 'Abbrechen',
    confirmLabel = 'Bestätigen',
    secondStep,
  } = confirm;
  if (secondStep) {
    return (
      <StagedConfirmDialog
        trigger={actionButton}
        firstStep={{
          alertSize: size,
          title: confirm.title,
          description: confirm.description,
          cancelLabel,
          confirmLabel,
          confirmVariant: variant,
        }}
        secondStep={{
          alertSize: size,
          title: secondStep.title,
          description: secondStep.description,
          children: (
            <AlertDialogFooter>
              <AlertDialogCancel>
                {secondStep.cancelLabel ?? 'Zurück'}
              </AlertDialogCancel>
              <AlertDialogAction
                type="button"
                variant={variant}
                onClick={() => runAction()}>
                {secondStep.confirmLabel ?? 'Ja, bestätigen'}
              </AlertDialogAction>
            </AlertDialogFooter>
          ),
        }}
      />
    );
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger render={actionButton} />
      <AlertDialogContent size={size}>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
          <AlertDialogDescription>{confirm.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            type="button"
            variant={variant}
            onClick={() => runAction()}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function BubblesSidebarLeaf({
  item,
  depth,
  isActive,
}: {
  item: BubblesSidebarItem;
  depth: number;
  isActive: boolean;
}) {
  const navigateHref = item.navigateHref ?? item.href;
  const { isMobile, setOpenMobile } = useSidebar();
  function closeDrawer() {
    if (isMobile) setOpenMobile(false);
  }

  if (depth === 0) {
    return (
      <SidebarMenuButton
        render={
          navigateHref ? (
            <Link
              href={navigateHref as Route}
              aria-current={isActive ? 'page' : undefined}
              prefetch={item.prefetch}
              onNavigate={closeDrawer}
            />
          ) : (
            <button type="button" aria-disabled="true" />
          )
        }
        isActive={isActive}
        aria-label={item.title}
        tooltip={item.title}
        className="h-11 rounded-xl px-3 text-[0.9375rem] font-medium group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-0! md:h-12 group-data-[collapsible=icon]:[&>span]:hidden [&>svg]:size-5">
        {item.icon ? <HugeiconsIcon icon={item.icon} strokeWidth={2} /> : null}
        <span data-overflow-text>{item.title}</span>
      </SidebarMenuButton>
    );
  }

  return (
    <OverflowTooltip text={item.title}>
      <SidebarMenuSubButton
        render={
          navigateHref ? (
            <Link
              href={navigateHref as Route}
              aria-current={isActive ? 'page' : undefined}
              prefetch={item.prefetch}
              onNavigate={closeDrawer}
            />
          ) : (
            <button type="button" aria-disabled="true" />
          )
        }
        isActive={isActive}
        className="min-h-9 translate-x-0 rounded-xs px-2.5 text-sm font-medium max-md:h-auto md:min-h-10 max-md:[&>span:last-child]:wrap-anywhere max-md:[&>span:last-child]:whitespace-normal [&>svg]:size-4">
        {item.icon ? <HugeiconsIcon icon={item.icon} strokeWidth={2} /> : null}
        <span data-overflow-text>{item.title}</span>
      </SidebarMenuSubButton>
    </OverflowTooltip>
  );
}

/** Open a group on entering its route and leave subsequent toggles to the user. */
function BubblesSidebarGroupItem({
  item,
  depth = 0,
  pathname,
}: BubblesSidebarNavItemProps) {
  const isActive = isBubblesSidebarItemActive(pathname, item);
  const { state, isMobile, setOpen } = useSidebar();
  const rail = !isMobile && state === 'collapsed';
  const [expanded, setExpanded] = useState(() =>
    isBubblesSidebarItemExpanded(pathname, item)
  );

  const trigger =
    depth === 0 ? (
      <SidebarMenuButton
        isActive={isActive}
        aria-label={item.title}
        tooltip={item.title}
        className="h-11 rounded-xl px-3 text-[0.9375rem] font-medium group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-0! md:h-12 group-data-[collapsible=icon]:[&>span]:hidden [&>svg]:size-5">
        {item.icon ? <HugeiconsIcon icon={item.icon} strokeWidth={2} /> : null}
        <span className="min-w-0 flex-1 truncate text-start" data-overflow-text>
          {item.title}
        </span>
        {item.count !== undefined && (
          <span className="text-xs tabular-nums opacity-80">{item.count}</span>
        )}
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          strokeWidth={2}
          className="ml-auto size-4 transition-transform duration-200 group-data-[collapsible=icon]:hidden group-data-open/collapsible:rotate-90 motion-reduce:transition-none"
        />
      </SidebarMenuButton>
    ) : (
      <SidebarMenuSubButton
        render={<button type="button" />}
        isActive={isActive}
        className="min-h-8 rounded-lg px-2.5 text-sm font-medium md:min-h-9 md:text-base [&>svg]:size-4">
        {item.icon ? <HugeiconsIcon icon={item.icon} strokeWidth={2} /> : null}
        <span className="min-w-0 flex-1 truncate text-start" data-overflow-text>
          {item.title}
        </span>
        {item.count !== undefined && (
          <span className="text-xs tabular-nums opacity-80">{item.count}</span>
        )}
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          strokeWidth={2}
          className="ml-auto size-4 transition-transform duration-200 group-data-open/collapsible:rotate-90 motion-reduce:transition-none"
        />
      </SidebarMenuSubButton>
    );

  const children = item.children ?? [];
  const Item = depth === 0 ? SidebarMenuItem : SidebarMenuSubItem;
  return (
    <Item>
      <Collapsible
        open={!rail && expanded}
        onOpenChange={(next) => {
          if (rail && next) setOpen(true);
          setExpanded(next);
        }}
        className="group/collapsible">
        {depth === 0 && item.navigateHref ? (
          <div className="flex items-center rounded-xs hover:bg-sidebar-accent hover:text-sidebar-accent-foreground has-[a[data-active]]:bg-sidebar-accent has-[a[data-active]]:text-sidebar-accent-foreground">
            <SidebarMenuButton
              render={<Link href={item.navigateHref as Route} />}
              aria-label={item.title}
              tooltip={item.title}
              isActive={pathname === item.href}
              className="h-11 min-w-0 flex-1 px-3 text-[0.9375rem] font-medium group-has-data-[sidebar=menu-action]/menu-item:pr-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! md:h-12 group-data-[collapsible=icon]:[&>span]:hidden [&>svg]:size-5">
              {item.icon ? (
                <HugeiconsIcon icon={item.icon} strokeWidth={2} />
              ) : null}
              <span>{item.title}</span>
            </SidebarMenuButton>
            <CollapsibleTrigger
              aria-label={item.title}
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xs group-data-[collapsible=icon]:hidden hover:bg-foreground/10 focus-visible:ring-2">
              <HugeiconsIcon
                aria-hidden
                icon={ArrowRight01Icon}
                strokeWidth={2}
                className="size-4 transition-transform duration-200 group-data-open/collapsible:rotate-90 motion-reduce:transition-none"
              />
            </CollapsibleTrigger>
          </div>
        ) : (
          <CollapsibleTrigger render={trigger} />
        )}
        <CollapsibleContent className="h-[var(--collapsible-panel-height)] overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
          <SidebarMenuSub className="mr-0 ml-[1.35rem] translate-x-0 pr-0 pl-2">
            {children.map((child) => (
              <BubblesSidebarNavItem
                key={child.id}
                item={child}
                depth={depth + 1}
                pathname={pathname}
              />
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </Item>
  );
}

function BubblesSidebarNavItem({
  item,
  depth = 0,
  pathname,
}: BubblesSidebarNavItemProps) {
  const hasChildren = (item.children?.length ?? 0) > 0;
  const isActive = isBubblesSidebarItemActive(pathname, item);
  const action = item.action;

  if (hasChildren) {
    return (
      <BubblesSidebarGroupItem
        key={isActive ? 'active' : 'inactive'}
        item={item}
        depth={depth}
        pathname={pathname}
      />
    );
  }

  if (depth === 0) {
    return (
      <SidebarMenuItem
        data-has-active-descendant={bubblesSidebarHasActiveDescendant(
          pathname,
          item
        )}>
        <BubblesSidebarLeaf item={item} depth={depth} isActive={isActive} />
        {action ? (
          <BubblesSidebarItemActionButton
            action={action}
            itemHref={item.href}
            pathname={pathname}
            showOnHover={action.showOnHover}
          />
        ) : null}
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuSubItem
      data-has-active-descendant={bubblesSidebarHasActiveDescendant(
        pathname,
        item
      )}>
      <BubblesSidebarLeaf item={item} depth={depth} isActive={isActive} />
      {action ? (
        <BubblesSidebarItemActionButton
          action={action}
          itemHref={item.href}
          pathname={pathname}
          nested
          showOnHover={action.showOnHover ?? true}
        />
      ) : null}
    </SidebarMenuSubItem>
  );
}

function NavigationSection({
  section,
  pathname,
}: {
  section: BubblesSidebarSection;
  pathname: string;
}) {
  const { state, isMobile, setOpen: setSidebarOpen } = useSidebar();
  const [open, setOpen] = useState(true);
  const rail = !isMobile && state === 'collapsed';
  if (rail && section.leading) {
    return (
      <SidebarGroup className="px-2 py-1.5">
        <SidebarMenuButton
          className="size-10! justify-center rounded-xs p-0! [&>svg]:size-5"
          aria-label={section.title}
          tooltip={section.title}
          isActive={section.items.some((item) =>
            isBubblesSidebarItemActive(pathname, item)
          )}
          onClick={() => {
            setOpen(true);
            setSidebarOpen(true);
          }}>
          {section.leading}
        </SidebarMenuButton>
      </SidebarGroup>
    );
  }
  const labelClass =
    'px-2 text-xs font-semibold tracking-[0.16em] text-sidebar-foreground/70 uppercase';
  const menu = (
    <SidebarGroupContent className="pt-1 text-sm">
      <SidebarMenu className="gap-1">
        {section.items.map((item) => (
          <BubblesSidebarNavItem
            key={item.id}
            item={item}
            pathname={pathname}
          />
        ))}
      </SidebarMenu>
    </SidebarGroupContent>
  );
  return (
    <SidebarGroup className="px-2 py-1.5">
      {section.collapsible && section.title ? (
        <Collapsible
          open={rail || open}
          onOpenChange={setOpen}
          className="group/section">
          <SidebarGroupLabel
            render={<CollapsibleTrigger />}
            className={cn(
              labelClass,
              'h-auto min-h-10 w-full cursor-pointer justify-between gap-2 py-2 text-start wrap-anywhere whitespace-normal group-data-[collapsible=icon]:hidden hover:text-sidebar-foreground'
            )}>
            {section.leading}
            <span className="min-w-0 flex-1">{section.title}</span>
            <HugeiconsIcon
              aria-hidden
              icon={ArrowRight01Icon}
              strokeWidth={2}
              className="mr-1 shrink-0 transition-transform duration-200 group-data-open/section:rotate-90 motion-reduce:transition-none"
            />
          </SidebarGroupLabel>
          <CollapsibleContent className="h-[var(--collapsible-panel-height)] overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
            {menu}
          </CollapsibleContent>
        </Collapsible>
      ) : (
        <>
          {section.title ? (
            <SidebarGroupLabel className={labelClass}>
              {section.title}
            </SidebarGroupLabel>
          ) : null}
          {menu}
        </>
      )}
    </SidebarGroup>
  );
}

export function BubblesSidebarNav({ sections }: BubblesSidebarNavProps) {
  const pathname = usePathname();
  return sections.map((section) =>
    section.items.length ? (
      <NavigationSection
        key={section.id}
        section={section}
        pathname={pathname}
      />
    ) : null
  );
}
