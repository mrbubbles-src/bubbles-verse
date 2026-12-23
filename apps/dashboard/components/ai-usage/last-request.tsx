'use client';

import type { UsageReceipt } from '@bubbles/ai/usage';

import { modelName, sourceName, usageFormats } from '@/lib/ai-usage/history';

import { useCopy } from '@/i18n/client';

export function LastRequest({ usage }: { usage: UsageReceipt }) {
  const { t, language } = useCopy();
  const { formatCost, formatTokens } = usageFormats[language];

  const {
    source,
    model,
    input,
    output,
    cached,
    reasoning,
    write30m,
    write12h,
    nanoUsd,
  } = usage;
  const writes =
    write30m === null || write12h === null ? null : write30m + write12h;
  return (
    <section
      aria-label={t('Letzte KI-Anfrage')}
      role="status"
      className="flex flex-col gap-1 rounded-lg bg-muted/50 p-3 text-sm tabular-nums">
      <strong>
        {t('Letzte Anfrage ·')} {modelName(model)} · {sourceName(source)}
      </strong>
      {input === null ? (
        <p>{t('OpenAI hat keine vollständigen Tokenzahlen gemeldet.')}</p>
      ) : (
        <>
          <p>
            {formatTokens(input)} {t('Eingabetokens ·')} {formatTokens(output)}{' '}
            {t('Ausgabetokens')}
          </p>
          <p className="text-muted-foreground">
            {t('Davon')} {formatTokens(cached)} {t('aus dem Cache,')}{' '}
            {formatTokens(writes)} {t('in den Cache geschrieben und')}{' '}
            {formatTokens(reasoning)} {t('Denktokens.')}
          </p>
        </>
      )}
      {nanoUsd !== null ? (
        <p>
          {source === 'api'
            ? t('Geschätzte API-Kosten')
            : t('API-Vergleich (über ChatGPT genutzt)')}{' '}
          · <strong>{formatCost(nanoUsd)}</strong>
        </p>
      ) : (
        <p>{t('Kostenschätzung nicht verfügbar.')}</p>
      )}
      {!usage.saved && (
        <p role="alert">
          {t('Dieser Messwert konnte nicht im Verlauf gespeichert werden.')}
        </p>
      )}
    </section>
  );
}
