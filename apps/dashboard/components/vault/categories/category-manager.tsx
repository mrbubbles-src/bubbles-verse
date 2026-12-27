'use client';

import type {
  VaultCategoryTreeLevelFilter,
  VaultCategoryTreeNode,
} from '@/lib/vault/category-tree';

import {
  filterVaultCategoryTree,
  getVaultCategoryOrder,
  getVaultCategoryTreeSummary,
} from '@/lib/vault/category-tree';

import { useRef, useState } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';
import {
  Field,
  FieldContent,
  FieldGroup,
  FieldLabel,
} from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

import { DashboardToolbar } from '@/components/dashboard-toolbar';
import { NewCategoryButton } from '@/components/vault/categories/category-dialog';
import { CategoryOrderEditor } from '@/components/vault/categories/category-order-editor';
import { CategoryTreeList } from '@/components/vault/categories/category-tree-list';
import { useCopy } from '@/i18n/client';

type CategoryManagerProps = {
  notice: string;
  categories: VaultCategoryTreeNode[];
  parentOptions: Array<{ id: string; name: string }>;
};

export function CategoryManager({
  notice,
  categories,
  parentOptions,
}: CategoryManagerProps) {
  const { t } = useCopy();

  const arrange = useRef<HTMLButtonElement>(null);
  const [arranging, setArranging] = useState(false);
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] =
    useState<VaultCategoryTreeLevelFilter>('all');
  if (arranging) {
    return (
      <CategoryOrderEditor
        categories={categories}
        notice={notice}
        onClose={() => {
          setArranging(false);
          requestAnimationFrame(() => arrange.current?.focus());
        }}
      />
    );
  }
  const sortable =
    categories.length > 1 ||
    categories.some((parent) => parent.children.length > 1);
  const levelFilterLabel =
    levelFilter === 'top-level'
      ? t('Nur Oberkategorien')
      : levelFilter === 'children'
        ? t('Nur Unterkategorien')
        : t('Alle Ebenen');
  const order = getVaultCategoryOrder(categories);
  const summary = getVaultCategoryTreeSummary(categories);
  const filteredCategories = filterVaultCategoryTree(categories, {
    query,
    level: levelFilter,
  });

  return (
    <section className="dashboard-collection">
      <DashboardToolbar
        notice={notice}
        title={t('Kategorien')}
        actions={
          <>
            {categories.length > 0 && (
              <Tooltip disabled={sortable}>
                <TooltipTrigger
                  closeOnClick={false}
                  render={
                    <Button
                      ref={arrange}
                      type="button"
                      disabled={!sortable}
                      focusableWhenDisabled
                      variant="outline"
                      className="aria-disabled:cursor-help aria-disabled:opacity-60"
                      onClick={() => setArranging(true)}
                    />
                  }>
                  {t('Anordnen')}
                </TooltipTrigger>
                <TooltipContent
                  role="tooltip"
                  side="bottom"
                  className="max-w-60">
                  {t(
                    'Zum Anordnen brauchst du zwei Oberkategorien oder zwei Unterkategorien derselben Gruppe.'
                  )}
                </TooltipContent>
              </Tooltip>
            )}
            <NewCategoryButton
              parentOptions={parentOptions}
              suggestions={order.suggestions}
            />
          </>
        }>
        {summary.topLevel}{' '}
        {summary.topLevel === 1 ? t('Oberkategorie') : t('Oberkategorien')} ·{' '}
        {summary.child}{' '}
        {summary.child === 1 ? t('Unterkategorie') : t('Unterkategorien')}
      </DashboardToolbar>

      <div className="dashboard-filters">
        <FieldGroup className="grid gap-3 @lg/filters:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] @lg/filters:items-end">
          <Field>
            <FieldLabel htmlFor="vault-category-query">{t('Suche')}</FieldLabel>
            <FieldContent>
              <Input
                id="vault-category-query"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('Name oder Beschreibung')}
              />
            </FieldContent>
          </Field>

          <Field>
            <FieldLabel htmlFor="vault-category-level-filter">
              {t('Filter')}
            </FieldLabel>
            <FieldContent>
              <Select
                value={levelFilter}
                name="level"
                onValueChange={(value) =>
                  setLevelFilter(value as VaultCategoryTreeLevelFilter)
                }>
                <SelectTrigger
                  id="vault-category-level-filter"
                  className="w-full">
                  <SelectValue>{levelFilterLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent align="start">
                  <SelectGroup>
                    <SelectItem value="all">{t('Alle Ebenen')}</SelectItem>
                    <SelectItem value="top-level">
                      {t('Nur Oberkategorien')}
                    </SelectItem>
                    <SelectItem value="children">
                      {t('Nur Unterkategorien')}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </FieldContent>
          </Field>
        </FieldGroup>
      </div>

      <CategoryTreeList
        key={JSON.stringify([query.trim(), levelFilter])}
        filtering={!!query.trim() || levelFilter !== 'all'}
        categories={filteredCategories}
        fullTree={categories}
        order={order}
        parentOptions={parentOptions}
        emptyState={
          query || levelFilter !== 'all'
            ? t(
                'Keine Kategorien passen gerade zu dieser Suche oder diesem Filter.'
              )
            : undefined
        }
      />
    </section>
  );
}
