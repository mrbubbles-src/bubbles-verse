'use client';

import type {
  getVaultEntryListPageModel,
  VaultEntryListFilters,
} from '@/lib/vault/entries';

import { buildVaultEntriesHref } from '@/lib/vault/entry-links';

import { useEffect, useRef, useState, useTransition } from 'react';

import { useRouter } from 'next/navigation';

import { DashboardToolbar } from '@/components/dashboard-toolbar';
import { useCopy } from '@/i18n/client';
import { NewPostButton } from './entry-category';
import { EntryFilterLink, VaultEntryFilters } from './vault-entry-filters';
import { VaultEntryList } from './vault-entry-list';

type Props = Awaited<ReturnType<typeof getVaultEntryListPageModel>> & {
  notice: string;
};

export function VaultEntryWorkspace({
  notice,
  categories,
  entries,
  filters,
  summary,
  pagination,
}: Props) {
  const { t, href } = useCopy();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const search = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [edit, setEdit] = useState({ base: filters, next: filters });
  // Keep rapid selections together until the next server snapshot arrives.
  const selection = edit.base === filters ? edit.next : filters;

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const field = search.current;
    if (field && !timer.current && field.value.trim() !== filters.query) {
      field.value = filters.query;
    }
  }, [filters.query]);

  function apply(changes: Partial<VaultEntryListFilters>) {
    clearTimeout(timer.current);
    timer.current = undefined;
    const field = search.current;
    if (field && changes.query !== undefined) field.value = changes.query;
    const next = {
      ...selection,
      query: field?.value.trim() ?? selection.query,
      ...changes,
      page: 1,
    };
    const target = buildVaultEntriesHref(next, {});
    if (target === buildVaultEntriesHref(selection, {})) return;
    setEdit({ base: filters, next });
    startTransition(() => router.replace(href(target), { scroll: false }));
  }

  function scheduleSearch() {
    clearTimeout(timer.current);
    if (!search.current?.value.trim()) return apply({});
    timer.current = setTimeout(() => apply({}), 250);
  }

  const statuses = [
    [
      'all',
      summary.totalEntries,
      summary.totalEntries === 1 ? t('Eintrag') : t('Einträge'),
    ],
    [
      'draft',
      summary.draftEntries,
      summary.draftEntries === 1 ? t('Entwurf') : t('Entwürfe'),
    ],
    ['published', summary.publishedEntries, t('veröffentlicht')],
  ] as const;
  const filtered =
    filters.query ||
    filters.status !== 'all' ||
    filters.categoryId ||
    filters.tags?.length;

  return (
    <section className="dashboard-collection" aria-busy={pending}>
      <DashboardToolbar
        notice={notice}
        title={t('Einträge')}
        actions={
          <NewPostButton
            categories={categories}
            initialCategoryId={selection.categoryId}
          />
        }>
        <nav
          className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
          aria-label={t('Nach Status filtern')}>
          {statuses.map(([status, count, title]) => (
            <EntryFilterLink
              key={status}
              selection={selection}
              changes={{ status: status === selection.status ? 'all' : status }}
              apply={apply}
              aria-current={status === selection.status ? 'page' : undefined}
              className="py-1.5 text-muted-foreground hover:text-foreground aria-current:font-semibold aria-current:text-primary">
              {count} {title}
            </EntryFilterLink>
          ))}
        </nav>
      </DashboardToolbar>
      <VaultEntryFilters
        categories={categories}
        selection={selection}
        apply={apply}
        search={search}
        scheduleSearch={scheduleSearch}
      />
      <VaultEntryList
        entries={entries}
        emptyState={
          filtered
            ? t('Keine Vault-Einträge passen gerade zu diesen Filtern.')
            : undefined
        }
        filters={selection}
        pagination={pagination}
        onFilter={apply}
      />
    </section>
  );
}
