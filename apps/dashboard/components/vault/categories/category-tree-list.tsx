'use client';

import type { VaultCategoryTreeNode } from '@/lib/vault/category-tree';

import {
  canAppendCategoryChild,
  getVaultCategoryOrder,
} from '@/lib/vault/category-tree';

import { useState } from 'react';

import { ManagementActionButton } from '@bubbles/ui/components/management-action-button';
import { StagedConfirmDialog } from '@bubbles/ui/components/staged-confirm-dialog';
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
import { Badge } from '@bubbles/ui/shadcn/badge';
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
  order?: ReturnType<typeof getVaultCategoryOrder>;
};

/**
 * Renders the flat hierarchical categories list with optional collapse state.
 */
export function CategoryTreeList({
  categories,
  parentOptions,
  emptyState: suppliedEmptyState,
  order = getVaultCategoryOrder(categories),
}: CategoryTreeListProps) {
  const { t } = useCopy();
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
      <CategoryDialogs>
        {categories.map((category) => (
          <CategoryTreeListItem
            key={category.id}
            category={category}
            parentOptions={parentOptions}
            parentName={null}
            order={order}
          />
        ))}
      </CategoryDialogs>
    </TooltipProvider>
  );
}

/**
 * Renders one visible category row plus its optional child list.
 *
 * The row stays deliberately flat: hierarchy through indentation and labels,
 * actions through small icon tools, and all editing through dialogs.
 */
function CategoryTreeListItem({
  category,
  parentName,
  order,
  parentOptions,
}: {
  category: VaultCategoryTreeNode;
  parentName: string | null;
  order: ReturnType<typeof getVaultCategoryOrder>;
  parentOptions: Array<{ id: string; name: string }>;
}) {
  const { t } = useCopy();

  const [isOpen, setIsOpen] = useState(true);
  const hasChildren = category.children.length > 0;
  const levelLabel =
    category.depth === 0
      ? t('Oberkategorie')
      : t('Unterkategorie{0}', parentName ? ` in ${parentName}` : '');

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <>
        <div
          className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 py-5 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
          style={{ paddingLeft: `${category.depth * 1.25}rem` }}>
          <div className="flex items-center pt-0.5">
            {hasChildren ? (
              <CollapsibleTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-10 [&_svg:not([class*='size-'])]:size-5"
                  />
                }
                aria-label={
                  isOpen
                    ? t('{0} einklappen', category.name)
                    : t('{0} ausklappen', category.name)
                }>
                <HugeiconsIcon
                  icon={isOpen ? ArrowDown01Icon : ArrowRight01Icon}
                  strokeWidth={2}
                />
              </CollapsibleTrigger>
            ) : (
              <span className="block size-10" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 space-y-2.5 wrap-anywhere">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-medium tracking-tight sm:text-xl">
                {category.name}
              </h2>
              <Badge
                className="h-auto min-h-6 max-w-full whitespace-normal"
                variant={category.depth === 0 ? 'default' : 'secondary'}>
                {levelLabel}
              </Badge>
            </div>

            <p className="text-base text-muted-foreground">
              {category.description || t('Keine Beschreibung hinterlegt.')}
            </p>

            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span>
                {category.entryCount}{' '}
                {category.entryCount === 1 ? t('Eintrag') : t('Einträge')}
              </span>
              {hasChildren ? (
                <span>
                  {category.children.length}{' '}
                  {category.children.length === 1
                    ? t('Unterkategorie')
                    : t('Unterkategorien')}
                </span>
              ) : null}
              <span>
                {t('Platz {0}', order.positions.get(category.id) ?? 1)}
              </span>
            </div>
          </div>

          <div className="col-start-2 flex items-center gap-1 sm:col-start-3">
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
        </div>

        {hasChildren ? (
          <CollapsibleContent>
            <div className="pb-2">
              {category.children.map((child) => (
                <CategoryTreeListItem
                  key={child.id}
                  category={child}
                  parentOptions={parentOptions}
                  parentName={category.name}
                  order={order}
                />
              ))}
            </div>
          </CollapsibleContent>
        ) : null}
      </>
    </Collapsible>
  );
}
