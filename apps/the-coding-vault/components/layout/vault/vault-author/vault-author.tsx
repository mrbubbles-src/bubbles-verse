'use client';

import type { IAuthorInfo } from '@/types/types';

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@bubbles/ui/shadcn/popover';

import { useCopy } from '@/i18n/client';
import VaultAuthorCard from './vault-author-card';

interface VaultAuthorProps {
  author: IAuthorInfo | string;
  dates: { createdAt: Date; updatedAt: Date };
}

const makeFormatter = (locale: string) =>
  new Intl.DateTimeFormat(locale, {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Render creation and revision times once and expose the same profile to pointer and keyboard users. */
export default function VaultAuthor({
  author,
  dates: { createdAt, updatedAt },
}: VaultAuthorProps) {
  const { t, language, locale } = useCopy();

  const formatter = makeFormatter(locale);
  const revised = createdAt.getTime() !== updatedAt.getTime();
  return (
    <section className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm wrap-anywhere text-muted-foreground">
      <p>
        <span className="font-medium">{t('Autor:')} </span>
        {typeof author === 'string' ? (
          <span className="font-semibold text-primary">{author}</span>
        ) : (
          <Popover>
            <PopoverTrigger
              type="button"
              openOnHover
              className="cursor-pointer font-semibold text-primary hover:text-primary/80 focus-visible:outline-2 motion-safe:transition-colors">
              {author.name || t('Profil anzeigen')}
            </PopoverTrigger>
            <PopoverContent
              align="start"
              aria-label={t('Autorenprofil')}
              className="w-fit max-w-[calc(100vw-2rem)] p-0">
              <VaultAuthorCard author={author} />
            </PopoverContent>
          </Popover>
        )}
      </p>
      <p>
        <span className="font-medium">{t('Erstellt:')} </span>
        <time dateTime={createdAt.toISOString()} className="text-foreground">
          {formatter.format(createdAt)}
          {language === 'de' ? ' Uhr' : null}
        </time>
      </p>
      {revised && (
        <p>
          <span className="font-medium">{t('Aktualisiert:')} </span>
          <time dateTime={updatedAt.toISOString()} className="text-foreground">
            {formatter.format(updatedAt)}
            {language === 'de' ? ' Uhr' : null}
          </time>
        </p>
      )}
    </section>
  );
}
