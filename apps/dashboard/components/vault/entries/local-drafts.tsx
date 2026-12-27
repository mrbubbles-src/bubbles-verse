'use client';

import type { VaultEntryCategoryOption } from '@/lib/vault/category-tree';
import type { LocalDraft } from '@/lib/vault/local-draft-storage';

import { discardLocalDraft } from '@/lib/vault/local-draft-storage';

import Link from 'next/link';

import { StagedConfirmDialog } from '@bubbles/ui/components/staged-confirm-dialog';
import { toast } from '@bubbles/ui/lib/sonner';
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
} from '@bubbles/ui/shadcn/alert-dialog';
import { Button } from '@bubbles/ui/shadcn/button';
import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import { DashboardToolbar } from '@/components/dashboard-toolbar';
import { useCopy } from '@/i18n/client';
import { useLocalDrafts } from './draft-context';
import { NewPostButton } from './entry-category';

export function LocalDrafts({
  notice,
  categories,
}: {
  notice: string;
  categories: VaultEntryCategoryOption[];
}) {
  const { t, href, language } = useCopy();
  const drafts = useLocalDrafts();
  const date = new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <section className="dashboard-collection">
      <DashboardToolbar
        notice={notice}
        title={t('Lokale Entwürfe')}
        actions={<NewPostButton categories={categories} />}>
        {t(
          'Nur in diesem Browser. Verwerfen ändert den gespeicherten Beitrag nicht.'
        )}
      </DashboardToolbar>
      {!drafts ? (
        <Skeleton className="h-20 w-full" />
      ) : drafts.unavailable ? (
        <p role="alert">{t('Der lokale Speicher ist nicht verfügbar.')}</p>
      ) : drafts.items.length === 0 ? (
        <p role="status">
          {t('In diesem Browser sind keine lokalen Entwürfe vorhanden.')}
        </p>
      ) : (
        <ul className="space-y-3">
          {drafts.items.map((item) => {
            const kind =
              item.kind === 'edit'
                ? t('Eintrag bearbeiten')
                : t('Neuer Eintrag');
            const title = item.title || kind;
            return (
              <li
                key={item.key}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xs bg-muted/40 px-4 py-3 sm:px-5">
                <Link
                  href={href(item.navigateHref)}
                  className="min-w-0 flex-1 basis-52 space-y-1.5 py-1 hover:text-primary focus-visible:ring-2">
                  <h2 className="line-clamp-2 text-lg font-semibold wrap-anywhere">
                    {title}
                  </h2>
                  <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    {item.title && <span>{kind}</span>}
                    {item.updatedAt ? (
                      <time dateTime={new Date(item.updatedAt).toISOString()}>
                        {date.format(item.updatedAt)}
                      </time>
                    ) : (
                      t('Früherer lokaler Entwurf')
                    )}
                  </span>
                </Link>
                <Discard item={item} title={title} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Discard({ item, title }: { item: LocalDraft; title: string }) {
  const { t } = useCopy();
  return (
    <StagedConfirmDialog
      trigger={
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label={`${t('Entwurf verwerfen')} – ${title}`}>
          {t('Verwerfen')}
        </Button>
      }
      firstStep={{
        title: t('Entwurf verwerfen?'),
        description: (
          <>
            <strong className="wrap-anywhere">{title}</strong> ·{' '}
            {t(
              'Nicht gespeicherte Änderungen an diesem lokalen Entwurf gehen verloren.'
            )}
          </>
        ),
        cancelLabel: t('Behalten'),
        confirmLabel: t('Weiter'),
        confirmVariant: 'destructive',
      }}
      secondStep={{
        title: t('Wirklich endgültig verwerfen?'),
        description: t(
          'Der lokale Entwurf wird sofort entfernt und lässt sich nicht wiederherstellen.'
        ),
        children: (
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Zurück')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!discardLocalDraft(item))
                  toast.error(
                    t(
                      'Dieser Entwurf hat sich geändert oder ist nicht mehr verfügbar.'
                    )
                  );
              }}>
              {t('Ja, verwerfen')}
            </AlertDialogAction>
          </AlertDialogFooter>
        ),
      }}
    />
  );
}
