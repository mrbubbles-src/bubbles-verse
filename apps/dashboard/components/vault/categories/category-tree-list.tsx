'use client';

import type { VaultCategoryTreeNode } from '@/lib/vault/category-tree';

import {
  canAppendCategoryChild,
  getVaultCategoryOrder,
} from '@/lib/vault/category-tree';

import { useState } from 'react';

import Link from 'next/link';

import { CategoryIcon } from '@bubbles/ui/components/category-icon';
import { ManagementActionButton } from '@bubbles/ui/components/management-action-button';
import { StagedConfirmDialog } from '@bubbles/ui/components/staged-confirm-dialog';
import { categoryIconKey } from '@bubbles/ui/lib/category-icons';
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  Delete02Icon,
  HugeiconsIcon,
  PencilEdit01Icon,
} from '@bubbles/ui/lib/hugeicons';
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
} from '@bubbles/ui/shadcn/alert-dialog';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@bubbles/ui/shadcn/collapsible';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

import {
  createVaultCategoryAction,
  deleteVaultCategoryAction,
  updateVaultCategoryAction,
} from '@/app/[lang]/(dashboard)/vault/categories/actions';
import {
  CategoryDialogs,
  CategoryDialogTrigger,
} from '@/components/vault/categories/category-dialog';
import { useCopy } from '@/i18n/client';

type CategoryTreeListProps = {
  categories: VaultCategoryTreeNode[];
  parentOptions: Array<{ id: string; name: string }>;
  emptyState?: string;
  filtering?: boolean;
  fullTree?: VaultCategoryTreeNode[];
  order?: ReturnType<typeof getVaultCategoryOrder>;
};

/** Keep group totals and ranks stable while search narrows the visible tree. */
export function CategoryTreeList({
  categories,
  parentOptions,
  emptyState: suppliedEmptyState,
  filtering = false,
  fullTree = categories,
  order = getVaultCategoryOrder(fullTree),
}: CategoryTreeListProps) {
  const { t } = useCopy();
  const totals = new Map(
    fullTree.map((parent) => [
      parent.id,
      parent.children.reduce(
        (sum, child) => sum + child.entryCount,
        parent.entryCount
      ),
    ])
  );
  const compact =
    categories.length > 6 ||
    categories.reduce(
      (count, category) => count + category.children.length,
      0
    ) > 12;
  const groups = categories
    .filter((item) => item.children.length)
    .map((item) => item.id);
  const [open, setOpen] = useState(
    () => new Set(filtering || !compact ? groups : [])
  );
  const expanded = groups.every((id) => open.has(id));

  function toggleGroup(id: string, value: boolean) {
    setOpen((current) => {
      const next = new Set(current);
      if (value) next.add(id);
      else next.delete(id);
      return next;
    });
  }
  const emptyState =
    suppliedEmptyState ??
    t(
      'Noch keine Kategorien. Lege deine erste Kategorie an, dann taucht sie hier direkt in der Verwaltung auf.'
    );

  if (categories.length === 0) {
    return (
      <div className="py-12 text-base text-muted-foreground">{emptyState}</div>
    );
  }

  return (
    <TooltipProvider>
      <div className="@container/tree space-y-2">
        {!filtering && groups.length > 1 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setOpen(new Set(expanded ? [] : groups))}>
            <HugeiconsIcon
              aria-hidden
              icon={expanded ? ArrowDown01Icon : ArrowRight01Icon}
            />
            {expanded ? t('Alle einklappen') : t('Alle ausklappen')}
          </Button>
        )}
        <CategoryDialogs>
          {categories.map((category) => (
            <CategoryTreeListItem
              key={category.id}
              isOpen={open.has(category.id)}
              onOpenChange={(value) => toggleGroup(category.id, value)}
              category={category}
              parentOptions={parentOptions}
              total={totals.get(category.id) ?? category.entryCount}
              order={order}
            />
          ))}
        </CategoryDialogs>
      </div>
    </TooltipProvider>
  );
}

type RowProps = {
  category: VaultCategoryTreeNode;
  order: ReturnType<typeof getVaultCategoryOrder>;
  parentOptions: CategoryTreeListProps['parentOptions'];
};

function CategoryTreeListItem({
  category,
  isOpen,
  onOpenChange,
  total,
  order,
  parentOptions,
}: RowProps & {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
}) {
  const { t, href } = useCopy();
  const hasChildren = category.children.length > 0;
  const title = (
    <>
      <span className="flex min-w-0 items-center gap-2.5">
        <CategoryIcon
          name={categoryIconKey(category.iconKey, category.slug)}
          className="size-5 shrink-0 text-primary"
        />
        <span className="min-w-0 wrap-anywhere">{category.name}</span>
        <span className="sr-only">{t('Oberkategorie')}</span>
        {hasChildren && (
          <HugeiconsIcon
            aria-hidden
            icon={ArrowRight01Icon}
            className={
              'size-4 shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:duration-200 ' +
              (isOpen ? 'rotate-90' : '')
            }
          />
        )}
      </span>
      {category.description && (
        <span className="mt-1 ml-7.5 line-clamp-2 text-sm font-normal wrap-anywhere text-muted-foreground">
          {category.description}
        </span>
      )}
    </>
  );

  return (
    <Collapsible open={isOpen} onOpenChange={onOpenChange}>
      <div className="relative grid min-w-0 items-center gap-x-4 gap-y-1 rounded-xs bg-primary/[.08] px-3 py-2 has-[button[aria-expanded]:hover]:bg-primary/[.14] motion-safe:transition-colors @3xl/tree:grid-cols-[minmax(0,1fr)_auto] @3xl/tree:px-4">
        <h2
          className="min-w-0 text-base font-semibold"
          aria-label={category.name}>
          {hasChildren ? (
            <CollapsibleTrigger
              className="block min-h-10 w-full cursor-pointer rounded-xs text-start after:absolute after:inset-0 hover:bg-transparent hover:text-primary focus-visible:ring-2"
              aria-label={
                isOpen
                  ? t('{0} einklappen', category.name)
                  : t('{0} ausklappen', category.name)
              }>
              {title}
            </CollapsibleTrigger>
          ) : (
            title
          )}
        </h2>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground tabular-nums">
          <span>{t('Platz {0}', order.positions.get(category.id) ?? 1)}</span>
          {hasChildren && (
            <span>
              {category.children.length}{' '}
              {category.children.length === 1
                ? t('Unterkategorie')
                : t('Unterkategorien')}
            </span>
          )}
          <Link
            className="relative inline-flex min-h-10 items-center text-primary"
            href={href(
              '/vault/entries?categoryId=' + encodeURIComponent(category.id)
            )}
            prefetch={false}
            aria-label={t('Einträge in {0}', category.name)}>
            {total} {total === 1 ? t('Eintrag') : t('Einträge')}
          </Link>
          <CategoryActions
            category={category}
            order={order}
            parentOptions={parentOptions}
          />
        </div>
      </div>
      {hasChildren && (
        <CollapsibleContent className="min-w-0">
          <ol
            className="ml-5 grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] gap-x-4 gap-y-1 py-1 @3xl/tree:ml-9"
            aria-label={t('Unterkategorien von {0}', category.name)}>
            {category.children.map((child) => (
              <li
                key={child.id}
                className="relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-xs p-2 focus-within:bg-primary/[.06] hover:bg-primary/[.06] motion-safe:transition-colors">
                <span className="flex min-h-10 items-center text-xs text-muted-foreground tabular-nums">
                  <span className="sr-only">
                    {t('Platz {0}', order.positions.get(child.id) ?? 1)}
                  </span>
                  <span aria-hidden>
                    {String(order.positions.get(child.id) ?? 1).padStart(
                      2,
                      '0'
                    )}
                  </span>
                </span>
                <div className="min-w-0 wrap-anywhere">
                  <div className="flex min-h-10 flex-wrap items-center gap-x-2">
                    <h3 className="min-w-0 text-sm font-medium">
                      <Link
                        href={href(
                          '/vault/entries?categoryId=' +
                            encodeURIComponent(child.id)
                        )}
                        prefetch={false}
                        className="after:absolute after:inset-0 hover:text-primary">
                        {child.name}
                      </Link>
                    </h3>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {child.entryCount}{' '}
                      {child.entryCount === 1 ? t('Eintrag') : t('Einträge')}
                    </span>
                  </div>
                  <span className="sr-only">
                    {t('Unterkategorie{0}', ' in ' + category.name)}
                  </span>
                  {child.description && (
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {child.description}
                    </p>
                  )}
                </div>
                <CategoryActions
                  category={child}
                  order={order}
                  parentOptions={parentOptions}
                />
              </li>
            ))}
          </ol>
        </CollapsibleContent>
      )}
    </Collapsible>
  );
}

function CategoryActions({ category, parentOptions, order }: RowProps) {
  const { t } = useCopy();
  return (
    <div className="relative ml-auto flex items-center justify-end">
      <Tooltip>
        <CategoryDialogTrigger
          action={updateVaultCategoryAction}
          dialogId={`vault-category-edit-${category.id}`}
          title={t('Kategorie bearbeiten')}
          description={t(
            'Passe Name, Beschreibung, Hierarchie und Sortierung gezielt an.'
          )}
          submitLabel={t('Speichern')}
          parentOptions={parentOptions}
          initialValues={category}
          trigger={
            <TooltipTrigger
              render={
                <ManagementActionButton
                  type="button"
                  tone="edit"
                  aria-label={t('Kategorie bearbeiten')}
                />
              }>
              <HugeiconsIcon icon={PencilEdit01Icon} strokeWidth={2} />
            </TooltipTrigger>
          }
        />
        <TooltipContent>{t('Bearbeiten')}</TooltipContent>
      </Tooltip>

      {canAppendCategoryChild({ parentDepth: category.depth }) ? (
        <Tooltip>
          <CategoryDialogTrigger
            action={createVaultCategoryAction}
            dialogId={`vault-category-child-${category.id}`}
            title={t('Unterkategorie anlegen')}
            description={t(
              'Lege direkt unter {0} eine neue Unterkategorie an.',
              category.name
            )}
            submitLabel={t('Unterkategorie anlegen')}
            parentOptions={parentOptions}
            suggestions={order.suggestions}
            fixedParent={{
              id: category.id,
              name: category.name,
            }}
            trigger={
              <TooltipTrigger
                render={
                  <ManagementActionButton
                    type="button"
                    tone="create"
                    aria-label={t('Unterkategorie anlegen')}
                  />
                }>
                <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
              </TooltipTrigger>
            }
          />
          <TooltipContent>{t('Unterkategorie anlegen')}</TooltipContent>
        </Tooltip>
      ) : null}

      <StagedConfirmDialog
        trigger={
          <Tooltip>
            <TooltipTrigger
              render={
                <ManagementActionButton
                  type="button"
                  tone="delete"
                  aria-label={t('Kategorie löschen')}
                />
              }>
              <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
            </TooltipTrigger>
            <TooltipContent>{t('Löschen')}</TooltipContent>
          </Tooltip>
        }
        firstStep={{
          title: t('Kategorie löschen?'),
          description: (
            <>
              {t('Möchtest du')}{' '}
              <span className="font-medium text-foreground">
                {category.name}
              </span>{' '}
              {t('wirklich aus der Kategorienverwaltung entfernen?')}
            </>
          ),
          confirmLabel: t('Löschen'),
        }}
        secondStep={{
          alertSize: 'sm',
          title: t('Wirklich endgültig löschen?'),
          description: t(
            'Kategorien mit Unterkategorien oder verknüpften Einträgen lassen sich weiterhin nicht entfernen.'
          ),
          children: (
            <form
              action={deleteVaultCategoryAction}
              className="flex flex-col gap-4">
              <input type="hidden" name="id" value={category.id} />
              <AlertDialogFooter>
                <AlertDialogCancel>{t('Zurück')}</AlertDialogCancel>
                <AlertDialogAction type="submit" variant="destructive">
                  {t('Ja, löschen')}
                </AlertDialogAction>
              </AlertDialogFooter>
            </form>
          ),
        }}
      />
    </div>
  );
}
