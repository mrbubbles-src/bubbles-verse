'use client';

import type { DashboardHomeRecentItem } from '@/lib/dashboard/home';

import Link from 'next/link';

import { RecentContentList } from '@/components/home/recent-content-list';
import { useCopy } from '@/i18n/client';

type HomeWorkAreaProps = {
  recentDrafts: DashboardHomeRecentItem[];
  recentUpdates: DashboardHomeRecentItem[];
};

export function HomeWorkArea({
  recentDrafts,
  recentUpdates,
}: HomeWorkAreaProps) {
  const { t, href } = useCopy();
  const updates = recentUpdates.filter(
    (update) => !recentDrafts.some((draft) => draft.id === update.id)
  );

  return (
    <div className="dashboard-console-grid">
      <section className="flex min-w-0 flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="dashboard-section-title">{t('Weiterarbeiten')}</h2>
          <Link
            href={href('/vault/entries?status=draft')}
            className="dashboard-meta transition-colors hover:text-foreground">
            {t('Alle ansehen')}
          </Link>
        </div>
        <div className="dashboard-studio-panel @container px-3 py-2 sm:px-4">
          <RecentContentList
            items={recentDrafts}
            showStatus
            emptyState={t('Gerade liegen keine offenen Entwürfe an.')}
            variant="compact"
          />
        </div>
      </section>

      <section className="flex min-w-0 flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="dashboard-section-title">{t('Letzte Inhalte')}</h2>
          <Link
            href={href('/vault/entries')}
            className="dashboard-meta transition-colors hover:text-foreground">
            {t('Alle ansehen')}
          </Link>
        </div>
        <div className="dashboard-studio-panel @container px-3 py-2 sm:px-4">
          <RecentContentList
            items={updates}
            emptyState={t(
              recentDrafts.length
                ? 'Keine weiteren Beiträge in den letzten Änderungen.'
                : 'Sobald du Inhalte bearbeitest, tauchen sie hier auf.'
            )}
            showStatus
            variant="compact"
          />
        </div>
      </section>
    </div>
  );
}
