'use client';

import type {
  VaultEntryCategoryOption,
  VaultEntryListFilters,
} from '@/lib/vault/entries';
import type { ComponentProps, RefObject } from 'react';

import { buildVaultEntriesHref } from '@/lib/vault/entry-links';

import Link from 'next/link';

import {
  Cancel01Icon,
  HugeiconsIcon,
  Search01Icon,
} from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';
import { Field, FieldGroup, FieldLabel } from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import { useCopy } from '@/i18n/client';
import { EntryCategoryFields } from './entry-category';

type Criteria = {
  selection: VaultEntryListFilters;
  apply: (changes: Partial<VaultEntryListFilters>) => void;
};

export function EntryFilterLink({
  selection,
  apply,
  changes,
  ...props
}: Criteria &
  Omit<ComponentProps<typeof Link>, 'href'> & {
    changes: Partial<VaultEntryListFilters>;
  }) {
  const { href } = useCopy();
  return (
    <Link
      {...props}
      prefetch={false}
      scroll={false}
      href={href(buildVaultEntriesHref(selection, { ...changes, page: 1 }))}
      onNavigate={(event) => {
        event.preventDefault();
        apply(changes);
      }}
    />
  );
}

export function VaultEntryFilters({
  categories,
  selection,
  apply,
  search,
  scheduleSearch,
}: Criteria & {
  categories: VaultEntryCategoryOption[];
  search: RefObject<HTMLInputElement | null>;
  scheduleSearch: () => void;
}) {
  const { t, href } = useCopy();
  const statuses = {
    all: t('Alle Status'),
    draft: t('Nur Entwürfe'),
    published: t('Nur veröffentlicht'),
  } satisfies Record<VaultEntryListFilters['status'], string>;
  const current = categories.find((item) => item.id === selection.categoryId);
  const parent = categories.find(
    (item) => !item.childSlug && item.topLevelSlug === current?.topLevelSlug
  );
  const active: Array<{
    key: string;
    label: string;
    changes: Partial<VaultEntryListFilters>;
  }> = [];
  if (selection.status !== 'all')
    active.push({
      key: 'status',
      label: statuses[selection.status],
      changes: { status: 'all' },
    });
  if (parent)
    active.push({
      key: 'parent',
      label: parent.name,
      changes: { categoryId: null },
    });
  if (current?.childSlug)
    active.push({
      key: 'child',
      label: current.name,
      changes: { categoryId: parent?.id ?? null },
    });
  for (const tag of selection.tags ?? [])
    active.push({
      key: 'tag-' + tag,
      label: tag,
      changes: { tags: selection.tags?.filter((item) => item !== tag) },
    });
  return (
    <form
      action={href('/vault/entries')}
      className="dashboard-filters"
      onSubmit={(event) => {
        event.preventDefault();
        apply({});
      }}>
      <input type="hidden" name="page" value="1" />
      <input type="hidden" name="pageSize" value={selection.pageSize} />
      <input
        type="hidden"
        name="categoryId"
        value={selection.categoryId ?? 'all'}
      />
      {selection.tags?.map((tag) => (
        <input type="hidden" name="tag" key={tag} value={tag} />
      ))}
      <FieldGroup className="grid items-end gap-3 @xs/filters:grid-cols-2 @4xl/filters:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))_auto]">
        <Field>
          <FieldLabel htmlFor="vault-entry-query">{t('Suche')}</FieldLabel>
          <div className="relative">
            <Input
              id="vault-entry-query"
              name="query"
              maxLength={120}
              ref={search}
              defaultValue={selection.query}
              onChange={(event) => {
                if (!(event.nativeEvent as InputEvent).isComposing)
                  scheduleSearch();
              }}
              onCompositionEnd={scheduleSearch}
              placeholder={t('Titel')}
              className="peer pr-10"
            />
            <Button
              type="submit"
              variant="ghost"
              size="icon-sm"
              className="absolute top-1/2 right-1 hidden -translate-y-1/2 peer-placeholder-shown:inline-flex"
              aria-label={t('Nach Titel suchen')}>
              <HugeiconsIcon aria-hidden icon={Search01Icon} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute top-1/2 right-1 -translate-y-1/2 peer-placeholder-shown:hidden"
              aria-label={t('Suche löschen')}
              onClick={() => {
                apply({ query: '' });
                search.current?.focus();
              }}>
              <HugeiconsIcon aria-hidden icon={Cancel01Icon} />
            </Button>
          </div>
        </Field>
        <Field>
          <FieldLabel htmlFor="vault-entry-status">Status</FieldLabel>
          <Select
            name="status"
            items={statuses}
            value={selection.status}
            onValueChange={(status) => {
              if (status) apply({ status });
            }}>
            <SelectTrigger id="vault-entry-status" className="w-full">
              <SelectValue className="min-w-0 truncate" />
            </SelectTrigger>
            <SelectContent align="start">
              <SelectGroup>
                {Object.entries(statuses).map(([key, title]) => (
                  <SelectItem key={key} value={key}>
                    {title}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <EntryCategoryFields
          filter
          categories={categories}
          categoryId={selection.categoryId}
          onChange={(categoryId) => apply({ categoryId })}
        />
        <Button
          className="@xs/filters:col-span-2 @xs/filters:justify-self-end @4xl/filters:col-span-1"
          type="button"
          onClick={() =>
            apply({ query: '', status: 'all', categoryId: null, tags: [] })
          }
          variant="ghost">
          {t('Zurücksetzen')}
        </Button>
      </FieldGroup>
      {active.length > 0 && (
        <div
          className="mt-3 flex flex-wrap items-center gap-2"
          role="group"
          aria-label={t('Aktive Filter')}>
          {active.map(({ key, label, changes }) => (
            <Button
              key={key}
              type="button"
              variant="secondary"
              size="sm"
              className="max-w-full gap-1.5 px-2.5 font-medium"
              aria-label={t('Filter {0} entfernen', label)}
              onClick={() => apply(changes)}>
              <span className="truncate">{label}</span>
              <HugeiconsIcon
                aria-hidden
                icon={Cancel01Icon}
                className="size-3.5"
              />
            </Button>
          ))}
        </div>
      )}
    </form>
  );
}
