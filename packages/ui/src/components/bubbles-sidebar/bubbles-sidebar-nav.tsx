'use client';

import type {
  BubblesSidebarItem,
  BubblesSidebarSection,
} from '@bubbles/ui/lib/bubbles-sidebar';
import type * as React from 'react';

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

    router.push(action.href);
    return true;
  };

  const actionButton = nested ? (
    <button
      type="button"
      aria-label={action.ariaLabel}
      data-slot="sidebar-menu-action"
      data-sidebar="menu-action"
      className={cn(
        'absolute top-1/2 right-1 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[calc(var(--radius-sm)-2px)] bg-transparent p-0 text-sidebar-foreground ring-sidebar-ring outline-hidden transition-[background-color,color,opacity,transform] duration-150 ease-out hover:bg-transparent hover:text-sidebar-accent-foreground focus-visible:bg-transparent focus-visible:text-sidebar-accent-foreground focus-visible:ring-2',
        'peer-hover/menu-sub-button:text-sidebar-accent-foreground peer-data-active/menu-sub-button:text-sidebar-accent-foreground',
        showOnHover &&
          'group-focus-within/menu-sub-item:opacity-100 group-hover/menu-sub-item:opacity-100 md:opacity-0',
        action.className
      )}
      onClick={action.confirm ? undefined : () => runAction()}>
      <HugeiconsIcon icon={action.icon} strokeWidth={2.25} />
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

  if (depth === 0) {
    return (
      <SidebarMenuButton
        render={
          navigateHref ? (
            <Link href={navigateHref} />
          ) : (
            <button type="button" aria-disabled="true" />
          )
        }
        isActive={isActive}
        tooltip={item.title}
        className="h-11 rounded-xl px-3 text-base font-medium group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-0! md:h-12 group-data-[collapsible=icon]:[&>span]:hidden [&>svg]:size-5">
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
            <Link href={navigateHref} />
          ) : (
            <button type="button" aria-disabled="true" />
          )
        }
        isActive={isActive}
        className="min-h-8 rounded-lg px-2.5 text-sm font-medium md:min-h-9 md:text-base [&>svg]:size-4">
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
  const shouldOpen = isBubblesSidebarItemExpanded(pathname, item);

  const trigger =
    depth === 0 ? (
      <SidebarMenuButton
        isActive={isActive}
        tooltip={item.title}
        className="h-11 rounded-xl px-3 text-base font-medium group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-0! md:h-12 group-data-[collapsible=icon]:[&>span]:hidden [&>svg]:size-5">
        {item.icon ? <HugeiconsIcon icon={item.icon} strokeWidth={2} /> : null}
        <span>{item.title}</span>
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
        <span>{item.title}</span>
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
        key={shouldOpen ? 'active' : 'inactive'}
        defaultOpen={shouldOpen}
        className="group/collapsible">
        <CollapsibleTrigger render={trigger} />
        <CollapsibleContent className="h-[var(--collapsible-panel-height)] overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
          <SidebarMenuSub>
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
      <BubblesSidebarGroupItem item={item} depth={depth} pathname={pathname} />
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

/**
 * Renders the shared recursive sidebar navigation from typed section data.
 */
export function BubblesSidebarNav({ sections }: BubblesSidebarNavProps) {
  const pathname = usePathname();

  return (
    <>
      {sections.map((section) => {
        if (!section.items.length) {
          return null;
        }

        return (
          <SidebarGroup key={section.id} className="px-3 py-2">
            {section.title ? (
              <SidebarGroupLabel className="px-1 text-xs font-semibold tracking-[0.18em] text-sidebar-foreground/55 uppercase">
                {section.title}
              </SidebarGroupLabel>
            ) : null}
            <SidebarGroupContent className="pt-1 text-sm">
              <SidebarMenu className="gap-1.5">
                {section.items.map((item) => (
                  <BubblesSidebarNavItem
                    key={item.id}
                    item={item}
                    pathname={pathname}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        );
      })}
    </>
  );
}
