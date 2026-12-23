'use client';

import { useState } from 'react';

import Image from 'next/image';

import { Button } from '@bubbles/ui/shadcn/button';

import { useCopy } from '@/i18n/client';
import Vaulty from '@/public/images/vaulty.png';

type ErrorProps = {
  error: unknown;
  retry: () => void;
};

/** Keep the page recoverable and let the visitor choose whether to send a numeric error reference. */
export default function VaultError({ error, retry }: ErrorProps) {
  const { t } = useCopy();

  const [status, setStatus] = useState<'idle' | 'pending' | 'sent' | 'failed'>(
    'idle'
  );
  const digest =
    error &&
    typeof error === 'object' &&
    'digest' in error &&
    typeof error.digest === 'string' &&
    /^\d{1,20}$/.test(error.digest)
      ? error.digest
      : undefined;

  /** Send only the optional reference and acknowledge delivery after a successful response. */
  async function report() {
    setStatus('pending');
    try {
      const response = await fetch('/api/error/report-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ digest }),
        redirect: 'error',
      });
      setStatus(response.ok ? 'sent' : 'failed');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <section className="flex min-h-[65dvh] flex-col items-center justify-center gap-6 p-4 text-center">
      <Image
        src={Vaulty}
        alt="Vaulty"
        placeholder="blur"
        blurDataURL={Vaulty.blurDataURL}
        width={250}
        height={250}
        className="motion-safe:animate-pulse"
      />
      <h1 className="text-3xl font-bold text-destructive">
        {t('Oh nein! Vaulty hat einen Fehler entdeckt.')}
      </h1>
      <p className="max-w-md text-lg font-semibold text-muted-foreground">
        {t('Die Seite konnte gerade nicht geladen werden.')}
      </p>
      <Button variant="secondary" onClick={retry}>
        {t('Nochmal versuchen')}
      </Button>
      <div className="max-w-md space-y-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {status === 'sent'
            ? t('Danke, die Meldung wurde übermittelt.')
            : status === 'failed'
              ? t('Die Meldung konnte nicht gesendet werden.')
              : t(
                  'Wenn du möchtest, kannst du einen Hinweis{0} an unseren Discord-Kanal senden.',
                  digest ? t(' mit der Fehlernummer {0}', digest) : ''
                )}
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={status === 'pending' || status === 'sent'}
          onClick={report}>
          {status === 'pending' ? t('Wird gesendet …') : t('Fehler melden')}
        </Button>
      </div>
    </section>
  );
}
