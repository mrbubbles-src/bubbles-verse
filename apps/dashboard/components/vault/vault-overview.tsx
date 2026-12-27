'use client';

import type {
  VaultOverviewModel,
  VaultOverviewRecentEntry,
} from '@/lib/vault/overview';

import { formatDashboardDate } from '@/lib/dashboard/dates';

import Link from 'next/link';

import { Badge } from '@bubbles/ui/shadcn/badge';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@bubbles/ui/shadcn/tabs';

import { DashboardToolbar } from '@/components/dashboard-toolbar';
import { useCopy } from '@/i18n/client';
import { NewCategoryButton } from './categories/category-dialog';
import { NewPostButton } from './entries/entry-category';

type VaultOverviewEntryListProps = {
  entries: VaultOverviewRecentEntry[];
  emptyState: string;
  showStatus?: boolean;
};

/**
 * Renders the flat work queue for the Vault overview tabs.
 *
 * Each row links straight into the editor so the overview behaves like a work
 * surface instead of a summary page.
 *
 * @param props Entries for one queue plus empty-state handling.
 * @returns Compact editorial list for the Vault overview.
 */
function VaultOverviewEntryList({
  entries,
  emptyState,
  showStatus = false,
}: VaultOverviewEntryListProps) {
  const { t, href, language } = useCopy();

  if (entries.length === 0) {
    return (
      <p className="py-12 text-base text-muted-foreground">{emptyState}</p>
    );
  }

  return (
    <div className="flex flex-col">
      {entries.map((entry) => (
        <div key={entry.id}>
          <Link
            href={href(`/vault/entries/${entry.id}`)}
            className="dashboard-soft-row group flex flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1.5">
                <p className="text-lg leading-tight font-semibold tracking-normal wrap-anywhere text-foreground sm:text-xl">
                  {entry.title}
                </p>
                <div className="dashboard-meta flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Badge
                    variant="secondary"
                    className="h-auto max-w-full wrap-anywhere whitespace-normal">
                    {entry.categoryLabel}
                  </Badge>
                  {showStatus ? (
                    <>
                      <span aria-hidden="true">•</span>
                      <Badge
                        variant={
                          entry.status === 'published' ? 'published' : 'draft'
                        }>
                        {entry.status === 'draft'
                          ? t('Entwurf')
                          : t('Veröffentlicht')}
                      </Badge>
                    </>
                  ) : null}
                </div>
              </div>

              <p className="text-base text-muted-foreground sm:text-right">
                {language === 'de'
                  ? entry.updatedAtLabel
                  : formatDashboardDate(entry.updatedAt, 'timestamp', language)}
              </p>
            </div>
          </Link>
        </div>
      ))}
    </div>
  );
}

/**
 * Renders the Coding Vault landing page as a focused work overview.
 *
 * The page intentionally skips intro copy and large cards. Instead it uses one
 * tabbed queue, two small actions, and a single status line.
 *
 * @param props Prepared overview model from `getVaultOverviewModel`.
 * @returns Flat Vault work overview inside the shared dashboard shell.
 */
export function VaultOverview({
  model,
  notice,
}: {
  model: VaultOverviewModel;
  notice: string;
}) {
  const { t, label } = useCopy();

  return (
    <div className="dashboard-collection">
      <DashboardToolbar
        notice={notice}
        title={t('Editor-Werkbank')}
        actions={
          <>
            <NewCategoryButton
              parentOptions={model.categories.filter((item) => !item.childSlug)}
              suggestions={model.suggestions}
              variant="secondary"
            />
            <NewPostButton categories={model.categories} />
          </>
        }>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          {model.statusItems.map((item, index) => (
            <span key={item.label} className="flex items-center gap-2">
              {index > 0 ? <span aria-hidden="true">•</span> : null}
              <span>{item.value}</span>
              <span>
                {item.label === 'Veröffentlicht'
                  ? t('veröffentlicht')
                  : label(item.label)}
              </span>
            </span>
          ))}
        </div>
      </DashboardToolbar>
      <section className="min-w-0">
        <Tabs defaultValue="drafts" className="gap-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="dashboard-section-title">{t('Weiterschreiben')}</h2>

            <TabsList
              variant="line"
              aria-label={t('Vault Arbeitslisten')}
              className="h-auto w-full max-w-full flex-wrap justify-start gap-x-3 gap-y-1 p-0 sm:w-auto sm:gap-x-5">
              <TabsTrigger
                value="drafts"
                className="px-0 py-2 text-sm sm:text-base">
                {t('Offene Entwürfe')}
              </TabsTrigger>
              <TabsTrigger
                value="updates"
                className="px-0 py-2 text-sm sm:text-base">
                {t('Zuletzt bearbeitet')}
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="drafts" className="mt-0">
            <VaultOverviewEntryList
              entries={model.recentDrafts}
              emptyState={t(
                'Gerade liegen keine offenen Entwürfe im Coding Vault.'
              )}
            />
          </TabsContent>

          <TabsContent value="updates" className="mt-0">
            <VaultOverviewEntryList
              entries={model.recentUpdates}
              emptyState={t(
                'Sobald du Einträge bearbeitest, tauchen sie hier auf.'
              )}
              showStatus
            />
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}
