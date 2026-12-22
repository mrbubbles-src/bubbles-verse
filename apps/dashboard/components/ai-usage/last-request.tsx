import type { UsageReceipt } from '@bubbles/ai/usage';

import {
  formatCost,
  formatTokens,
  modelName,
  sourceName,
} from '@/lib/ai-usage/history';

export function LastRequest({ usage }: { usage: UsageReceipt }) {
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
      aria-label="Letzte KI-Anfrage"
      role="status"
      className="flex flex-col gap-1 rounded-lg bg-muted/50 p-3 text-sm tabular-nums">
      <strong>
        Letzte Anfrage · {modelName(model)} · {sourceName(source)}
      </strong>
      {input === null ? (
        <p>OpenAI hat keine vollständigen Tokenzahlen gemeldet.</p>
      ) : (
        <>
          <p>
            {formatTokens(input)} Eingabetokens · {formatTokens(output)}{' '}
            Ausgabetokens
          </p>
          <p className="text-muted-foreground">
            Davon {formatTokens(cached)} aus dem Cache, {formatTokens(writes)}{' '}
            in den Cache geschrieben und {formatTokens(reasoning)} Denktokens.
          </p>
        </>
      )}
      {nanoUsd !== null ? (
        <p>
          {source === 'api'
            ? 'Geschätzte API-Kosten'
            : 'API-Vergleich (über ChatGPT genutzt)'}{' '}
          · <strong>{formatCost(nanoUsd)}</strong>
        </p>
      ) : (
        <p>Kostenschätzung nicht verfügbar.</p>
      )}
      {!usage.saved && (
        <p role="alert">
          Dieser Messwert konnte nicht im Verlauf gespeichert werden.
        </p>
      )}
    </section>
  );
}
