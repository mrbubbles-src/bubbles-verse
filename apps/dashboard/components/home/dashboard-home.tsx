'use client';

import type { DashboardHomeModel } from '@/lib/dashboard/home';

import Image from 'next/image';
import Link from 'next/link';

import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import { HomeWorkArea } from '@/components/home/home-work-area';
import { ModuleStatusLine } from '@/components/home/module-status-line';
import { QuickActions } from '@/components/home/quick-actions';
import { useCopy } from '@/i18n/client';
import Orbit from '@/public/images/icon/bubbles-verse-dashboard-icon.webp';

type HomeProps =
  | { model: DashboardHomeModel; loading?: false }
  | {
      model: Pick<DashboardHomeModel, 'canManageVault' | 'quickActions'>;
      loading: true;
    };

export function DashboardHome({ model, loading }: HomeProps) {
  const { t, href } = useCopy();
  const website = model.quickActions.filter((action) =>
    action.href.startsWith('/website/')
  );
  const vault = model.quickActions.filter((action) =>
    action.href.startsWith('/vault/')
  );
  const account = model.quickActions.filter(
    (action) => !website.includes(action) && !vault.includes(action)
  );
  const summary =
    !loading && model.appSummaries.find((app) => app.appSlug === 'vault');
  return (
    <div className="dashboard-home">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="flex items-center gap-3 sm:gap-5">
          <Image
            src={Orbit}
            alt=""
            width={80}
            height={80}
            className="size-14 object-contain sm:size-20"
            sizes="80px"
          />
          <h1 className="font-heading text-3xl font-semibold sm:text-4xl">
            {t('Zentrale')}
          </h1>
        </div>
        {account.length > 0 && (
          <QuickActions actions={account} compact={model.canManageVault} />
        )}
      </header>

      {model.canManageVault && (
        <>
          <nav
            className={website.length ? 'dashboard-console-grid' : 'min-w-0'}
            aria-label={t('Schnellstart')}>
            {website.length > 0 && (
              <section className="min-w-0 space-y-3">
                <h2 className="dashboard-section-title">Website</h2>
                <QuickActions actions={website} />
              </section>
            )}
            <section className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
                <h2 className="dashboard-section-title">
                  <Link className="hover:text-primary" href={href('/vault')}>
                    Coding Vault
                  </Link>
                </h2>
                {summary && <ModuleStatusLine summary={summary} />}
              </div>
              <QuickActions actions={vault} />
            </section>
          </nav>
          {loading ? (
            <div
              role="status"
              aria-label={t('Dashboard lädt')}
              className="dashboard-console-grid">
              <Skeleton className="h-36" />
              <Skeleton className="h-36" />
            </div>
          ) : (
            <HomeWorkArea
              recentDrafts={model.recentDrafts}
              recentUpdates={model.recentUpdates}
            />
          )}
        </>
      )}
    </div>
  );
}
