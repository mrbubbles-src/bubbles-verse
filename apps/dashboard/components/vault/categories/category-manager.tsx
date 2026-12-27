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

import { useState } from 'react';

import { Add01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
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

import { createVaultCategoryAction } from '@/app/[lang]/(dashboard)/vault/categories/actions';
import {
  CategoryDialogs,
  CategoryDialogTrigger,
} from '@/components/vault/categories/category-dialog';
import { CategoryTreeList } from '@/components/vault/categories/category-tree-list';
import { useCopy } from '@/i18n/client';

type CategoryManagerProps = {
  categories: VaultCategoryTreeNode[];
  parentOptions: Array<{ id: string; name: string }>;
};

/**
 * Coordinates the flat categories management view with local search/filter
 * state while keeping create/edit flows inside dialogs.
 */
export function CategoryManager({
  categories,
  parentOptions,
}: CategoryManagerProps) {
  const { t } = useCopy();

  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] =
    useState<VaultCategoryTreeLevelFilter>('all');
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
    <section className="flex flex-col gap-4 sm:gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {t('Kategorien')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {summary.total}{' '}
            {summary.total === 1 ? t('Kategorie') : t('Kategorien')} ·{' '}
            {summary.topLevel}{' '}
            {summary.topLevel === 1 ? t('Oberkategorie') : t('Oberkategorien')}{' '}
            · {summary.child}{' '}
            {summary.child === 1 ? t('Unterkategorie') : t('Unterkategorien')}
          </p>
        </div>

        <CategoryDialogs>
          <CategoryDialogTrigger
            action={createVaultCategoryAction}
            suggestions={order.suggestions}
            dialogId="vault-category-create"
            title={t('Neue Kategorie')}
            description={t(
              'Lege eine neue Oberkategorie oder direkte Unterkategorie an.'
            )}
            submitLabel={t('Kategorie anlegen')}
            parentOptions={parentOptions}
            trigger={
              <Button type="button" className="w-full sm:w-auto">
                <HugeiconsIcon
                  icon={Add01Icon}
                  strokeWidth={2}
                  data-icon="inline-start"
                />
                {t('Neue Kategorie')}
              </Button>
            }
          />
        </CategoryDialogs>
      </div>

      <div className="py-4 sm:py-5">
        <FieldGroup className="grid gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(12rem,0.7fr)] md:items-end">
          <Field>
            <FieldLabel htmlFor="vault-category-query">{t('Suche')}</FieldLabel>
            <FieldContent>
              <Input
                id="vault-category-query"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('Nach Name oder Beschreibung suchen')}
              />
            </FieldContent>
          </Field>

          <Field>
            <FieldLabel htmlFor="vault-category-level-filter">
              {t('Filter')}
            </FieldLabel>
            <FieldContent>
              <Select
                defaultValue={levelFilter}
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
        categories={filteredCategories}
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
