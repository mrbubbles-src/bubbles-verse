'use client';

import type {
  VaultEntryCategoryOption,
  VaultEntryListFilters,
} from '@/lib/vault/entries';

import Link from 'next/link';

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

const statuses = {
  all: 'Alle Status',
  draft: 'Nur Entwürfe',
  published: 'Nur veröffentlicht',
} satisfies Record<VaultEntryListFilters['status'], string>;

type VaultEntryFiltersProps = {
  categories: VaultEntryCategoryOption[];
  filters: VaultEntryListFilters;
};

/**
 * Renders the compact filter bar for the Vault entry list.
 *
 * Filters stay URL-based so editors can reload, bookmark, or share a specific
 * list state without recreating it manually.
 */
export function VaultEntryFilters({
  categories,
  filters,
}: VaultEntryFiltersProps) {
  const categoryItems = [
    { value: 'all', label: 'Alle Kategorien' },
    ...categories.map((category) => ({
      value: category.id,
      label: category.label,
    })),
  ];
  const key = JSON.stringify([
    filters.query,
    filters.status,
    filters.categoryId,
  ]);

  return (
    <form key={key} action="/vault/entries" className="py-4 sm:py-5">
      <input type="hidden" name="page" value="1" />
      <input type="hidden" name="pageSize" value={String(filters.pageSize)} />

      <FieldGroup className="grid gap-3 md:grid-cols-[minmax(0,1.25fr)_minmax(12rem,0.75fr)_minmax(12rem,0.9fr)_auto] md:items-end">
        <Field>
          <FieldLabel htmlFor="vault-entry-query">Suche</FieldLabel>
          <FieldContent>
            <Input
              id="vault-entry-query"
              name="query"
              defaultValue={filters.query}
              placeholder="Nach Titel suchen"
            />
          </FieldContent>
        </Field>

        <Field>
          <FieldLabel htmlFor="vault-entry-status">Status</FieldLabel>
          <FieldContent>
            <Select
              defaultValue={filters.status}
              name="status"
              items={statuses}>
              <SelectTrigger id="vault-entry-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  {Object.entries(statuses).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </FieldContent>
        </Field>

        <Field>
          <FieldLabel htmlFor="vault-entry-category-filter">
            Kategorie
          </FieldLabel>
          <FieldContent>
            <Select
              defaultValue={filters.categoryId ?? 'all'}
              name="categoryId"
              items={categoryItems}>
              <SelectTrigger
                id="vault-entry-category-filter"
                className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  {categoryItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </FieldContent>
        </Field>

        <div className="flex items-center gap-2 md:justify-end">
          <Button type="submit" variant="outline">
            Anwenden
          </Button>
          <Button
            render={<Link href="/vault/entries" />}
            nativeButton={false}
            variant="ghost">
            Zurücksetzen
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
