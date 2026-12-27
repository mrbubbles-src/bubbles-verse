'use client';

import type { DashboardHomeSummary } from '@/lib/dashboard/home';

import Link from 'next/link';

import { useCopy } from '@/i18n/client';

export function ModuleStatusLine({
  summary,
}: {
  summary: DashboardHomeSummary;
}) {
  const { t, href } = useCopy();
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground tabular-nums">
      <Link
        className="hover:text-primary"
        href={href('/vault/entries?status=draft')}>
        {t('Entwürfe')}{' '}
        <strong className="text-foreground">{summary.draftCount}</strong>
      </Link>
      <Link
        className="hover:text-primary"
        href={href('/vault/entries?status=published')}>
        {t('Veröffentlicht')}{' '}
        <strong className="text-foreground">{summary.publishedCount}</strong>
      </Link>
    </div>
  );
}
