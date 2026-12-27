'use client';

import type {
  VaultEntryListFilters,
  VaultEntryListItem,
  VaultEntryListPagination,
} from '@/lib/vault/entries';

import { formatDashboardDate } from '@/lib/dashboard/dates';
import { buildVaultEntriesHref } from '@/lib/vault/entry-links';
import { mutateVaultEntry } from '@/lib/vault/entry-mutations';

import { useState } from 'react';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { ManagementActionButton } from '@bubbles/ui/components/management-action-button';
import {
  ManagementTable,
  ManagementTableBody,
  ManagementTableCell,
  ManagementTableHead,
  ManagementTableHeader,
  ManagementTableHeaderRow,
  ManagementTableRow,
} from '@bubbles/ui/components/management-table';
import { Pagination } from '@bubbles/ui/components/pagination';
import { StagedConfirmDialog } from '@bubbles/ui/components/staged-confirm-dialog';
import {
  Delete02Icon,
  HugeiconsIcon,
  PencilEdit01Icon,
  PlayCircle02Icon,
} from '@bubbles/ui/lib/hugeicons';
import { toast } from '@bubbles/ui/lib/sonner';
import {
  AlertDialogCancel,
  AlertDialogFooter,
} from '@bubbles/ui/shadcn/alert-dialog';
import { Badge } from '@bubbles/ui/shadcn/badge';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

import { useCopy } from '@/i18n/client';
import { EntryTags } from './entry-tags';
import { EntryFilterLink } from './vault-entry-filters';

type VaultEntryListProps = {
  entries: VaultEntryListItem[];
  filters: VaultEntryListFilters;
  onFilter: (changes: Partial<VaultEntryListFilters>) => void;
  pagination: VaultEntryListPagination;
  emptyState?: string;
};

/**
 * Renders the real Vault management table with icon actions and classic
 * pagination while keeping deletion inside the list view.
 */
export function VaultEntryList({
  entries,
  filters,
  onFilter,
  pagination,
  emptyState: suppliedEmptyState,
}: VaultEntryListProps) {
  const { t, href, label, language } = useCopy();
  const emptyState =
    suppliedEmptyState ??
    t(
      'Noch keine Vault-Einträge. Lege deinen ersten Eintrag an und er taucht hier direkt in der Redaktionsliste auf.'
    );

  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);

  /** Delete only after the second confirmation and allow retry on any failure. */
  async function handleDeleteConfirmed(entry: VaultEntryListItem) {
    if (deletingEntryId) {
      return;
    }

    setDeletingEntryId(entry.id);

    const error = await mutateVaultEntry({ mode: 'delete', id: entry.id });
    setDeletingEntryId(null);
    if (error) {
      toast.error(label(error));
      return;
    }
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set('entry', 'deleted');
    router.push(`${pathname}?${nextParams.toString()}`);
    router.refresh();
  }

  function handlePageSizeChange(pageSize: string) {
    router.push(
      href(
        buildVaultEntriesHref(filters, {
          page: 1,
          pageSize: Number(pageSize) as VaultEntryListFilters['pageSize'],
        })
      )
    );
  }

  if (entries.length === 0) {
    return (
      <div className="py-12 text-base text-muted-foreground">{emptyState}</div>
    );
  }

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-5">
        <div className="@container/posts">
          <ManagementTable className="vault-posts table-fixed border-collapse">
            <ManagementTableHeader className="sr-only @3xl/posts:not-sr-only">
              <ManagementTableHeaderRow>
                <ManagementTableHead>{t('Titel')}</ManagementTableHead>
                <ManagementTableHead className="w-32">
                  Status
                </ManagementTableHead>
                <ManagementTableHead className="w-[23%]">
                  {t('Tags')}
                </ManagementTableHead>
                <ManagementTableHead className="w-44">
                  {t('Zuletzt bearbeitet')}
                </ManagementTableHead>
                <ManagementTableHead className="w-36 text-right">
                  {t('Aktionen')}
                </ManagementTableHead>
              </ManagementTableHeaderRow>
            </ManagementTableHeader>
            <ManagementTableBody>
              {entries.map((entry) => (
                <ManagementTableRow
                  key={entry.id}
                  className="border-0 transition-colors focus-within:bg-muted/40">
                  <ManagementTableCell>
                    <div className="min-w-0">
                      <Link
                        href={href(`/vault/entries/${entry.id}`)}
                        className="font-medium wrap-anywhere underline-offset-4 hover:underline">
                        {entry.title}
                      </Link>
                      {entry.description ? (
                        <div className="mt-1.5">
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <span className="inline-block max-w-full truncate align-top text-sm text-muted-foreground">
                                  {entry.description}
                                </span>
                              }
                            />
                            <TooltipContent className="max-w-sm text-pretty">
                              {entry.description}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      ) : null}
                    </div>
                  </ManagementTableCell>
                  <ManagementTableCell>
                    <EntryFilterLink
                      selection={filters}
                      apply={onFilter}
                      changes={{
                        status:
                          entry.status === filters.status
                            ? 'all'
                            : entry.status,
                      }}
                      aria-label={
                        entry.status === filters.status
                          ? t(
                              'Filter {0} entfernen',
                              entry.status === 'published'
                                ? t('Nur veröffentlicht')
                                : t('Nur Entwürfe')
                            )
                          : entry.status === 'published'
                            ? t('Nur veröffentlicht')
                            : t('Nur Entwürfe')
                      }
                      className="inline-flex min-h-8 items-center rounded-xs hover:brightness-110 focus-visible:ring-2">
                      <Badge
                        variant={
                          entry.status === 'published' ? 'published' : 'draft'
                        }>
                        {entry.status === 'published'
                          ? t('Veröffentlicht')
                          : t('Entwurf')}
                      </Badge>
                    </EntryFilterLink>
                  </ManagementTableCell>
                  <ManagementTableCell>
                    <EntryTags
                      tags={entry.tags}
                      selection={filters}
                      apply={onFilter}
                    />
                  </ManagementTableCell>
                  <ManagementTableCell className="text-sm text-muted-foreground">
                    {language === 'de'
                      ? entry.updatedAtLabel
                      : formatDashboardDate(
                          entry.updatedAt,
                          'timestamp',
                          language
                        )}
                  </ManagementTableCell>
                  <ManagementTableCell className="whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1">
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <ManagementActionButton
                              render={
                                <Link
                                  href={href(`/vault/entries/${entry.id}`)}
                                />
                              }
                              nativeButton={false}
                              tone="edit"
                              aria-label={t('Eintrag bearbeiten')}
                            />
                          }>
                          <HugeiconsIcon
                            icon={PencilEdit01Icon}
                            strokeWidth={2}
                          />
                        </TooltipTrigger>
                        <TooltipContent>{t('Bearbeiten')}</TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        {entry.previewHref ? (
                          <TooltipTrigger
                            render={
                              <ManagementActionButton
                                render={
                                  <a
                                    href={href(entry.previewHref)}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label={t('Vorschau öffnen')}
                                  />
                                }
                                nativeButton={false}
                                tone="preview"
                                aria-label={t('Vorschau öffnen')}
                              />
                            }>
                            <HugeiconsIcon
                              icon={PlayCircle02Icon}
                              strokeWidth={2}
                            />
                          </TooltipTrigger>
                        ) : (
                          <TooltipTrigger
                            render={
                              <ManagementActionButton
                                type="button"
                                tone="preview"
                                aria-label={t('Vorschau öffnen')}
                                disabled
                              />
                            }>
                            <HugeiconsIcon
                              icon={PlayCircle02Icon}
                              strokeWidth={2}
                            />
                          </TooltipTrigger>
                        )}
                        <TooltipContent>
                          {entry.previewHref
                            ? t('Vorschau')
                            : t('Vorschau wird separat integriert')}
                        </TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger
                          render={<span className="inline-flex" />}>
                          <StagedConfirmDialog
                            trigger={
                              <ManagementActionButton
                                tone="delete"
                                type="button"
                                aria-label={t('Eintrag löschen')}
                                disabled={deletingEntryId === entry.id}>
                                <HugeiconsIcon
                                  icon={Delete02Icon}
                                  strokeWidth={2}
                                />
                              </ManagementActionButton>
                            }
                            firstStep={{
                              alertSize: 'sm',
                              title: t('Eintrag löschen?'),
                              description: (
                                <>
                                  {t('Möchtest du')}{' '}
                                  <span className="font-medium text-foreground">
                                    {entry.title}
                                  </span>{' '}
                                  {t('wirklich aus dem Vault entfernen?')}
                                </>
                              ),
                              confirmLabel: t('Löschen'),
                            }}
                            secondStep={{
                              alertSize: 'sm',
                              title: t('Wirklich endgültig löschen?'),
                              description: (
                                <>
                                  {t('Der Eintrag')}{' '}
                                  <span className="font-medium text-foreground">
                                    {entry.title}
                                  </span>{' '}
                                  {t('wird dauerhaft entfernt.')}
                                </>
                              ),
                              children: (
                                <AlertDialogFooter>
                                  <AlertDialogCancel>
                                    {t('Zurück')}
                                  </AlertDialogCancel>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    onClick={() => handleDeleteConfirmed(entry)}
                                    disabled={deletingEntryId === entry.id}>
                                    {deletingEntryId === entry.id
                                      ? t('Lösche…')
                                      : t('Ja, löschen')}
                                  </Button>
                                </AlertDialogFooter>
                              ),
                            }}
                          />
                        </TooltipTrigger>
                        <TooltipContent>{t('Löschen')}</TooltipContent>
                      </Tooltip>
                    </div>
                  </ManagementTableCell>
                </ManagementTableRow>
              ))}
            </ManagementTableBody>
          </ManagementTable>
        </div>

        {pagination.showPagination ? (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            label={t(
              'Seite {0} von {1}',
              pagination.page,
              pagination.totalPages
            )}
            getPageHref={(page) =>
              href(buildVaultEntriesHref(filters, { page }))
            }
            pageSize={pagination.pageSize}
            pageSizeLabel={t('Items pro Seite')}
            pageSizeOptions={pagination.pageSizeOptions}
            onPageSizeChange={(pageSize) =>
              handlePageSizeChange(String(pageSize))
            }
          />
        ) : null}
      </div>
    </TooltipProvider>
  );
}
