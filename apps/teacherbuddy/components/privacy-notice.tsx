'use client';

import {
  isPrivacyNoticeAcknowledged,
  setPrivacyNoticeAcknowledged,
} from '@/lib/storage';

import { useEffect, useState } from 'react';

import { legalLinks } from '@bubbles/footer/legal';
import { cn } from '@bubbles/ui/lib/utils';
import { Button } from '@bubbles/ui/shadcn/button';

import { useCopy } from '@/i18n/client';

/** Keep the local-storage hint visible without covering the footer at the end of the page. */
export default function PrivacyNotice() {
  const { t, language } = useCopy();

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isPrivacyNoticeAcknowledged()) {
      queueMicrotask(() => setOpen(true));
    }
  }, []);

  function handleUnderstood() {
    setPrivacyNoticeAcknowledged();
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'sticky bottom-4 z-50 mx-auto mb-4 w-[calc(100%-2rem)] max-w-lg',
        'rounded-lg border border-border bg-background/95 px-4 py-3 shadow-lg backdrop-blur-sm',
        'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4'
      )}>
      <p className="text-sm text-muted-foreground">
        {t(
          'Your classes and quizzes stay in this browser. Clearing site data removes them.'
        )}{' '}
        <a
          className="underline underline-offset-2"
          href={legalLinks('teacherbuddy', language)[1].href}
          target="_blank"
          rel="noopener noreferrer">
          {t('Privacy')}
        </a>
      </p>
      <Button size="sm" onClick={handleUnderstood} className="shrink-0">
        {t('Understood')}
      </Button>
    </div>
  );
}
