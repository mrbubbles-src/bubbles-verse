'use client';

import type { summarize } from '@/lib/ai-usage/history';

import { usageFormats } from '@/lib/ai-usage/history';

import { useState } from 'react';

import { cn } from '@bubbles/ui/lib/utils';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

import { useCopy } from '@/i18n/client';

type Series = ReturnType<typeof summarize>['series'];
const metrics = [
  { value: 'tokens', label: 'Tokens' },
  { value: 'apiCost', label: 'API-Kosten' },
  { value: 'planCost', label: 'API-Vergleich für ChatGPT' },
] as const;

/** The two money series are mutually exclusive so plan estimates never stack on API spend. */
export function UsageTrend({ series }: { series: Series }) {
  const { t, language, label: translate } = useCopy();
  const { shortDate, formatCost, formatTokens } = usageFormats[language];
  const options = metrics.map((metric) => ({
    ...metric,
    label: translate(metric.label),
  }));

  const [mode, setMode] = useState<(typeof options)[number]['value']>('tokens');
  const [active, select] = useState<number | null>(null);
  const tokens = mode === 'tokens';
  const plan = mode === 'planCost';
  const value = (day: Series[number]) =>
    mode === 'tokens' ? day.api + day.chatgpt : day[mode];
  const format = tokens ? formatTokens : formatCost;
  const max = Math.max(...series.map(value));
  const lastActive = series.reduce(
    (previous, day, i) => (value(day) > 0 ? i : previous),
    -1
  );
  const index = active ?? (lastActive < 0 ? series.length - 1 : lastActive);
  const current = series[index]!;
  const label = (d: Series[number]) => {
    const missed = tokens
      ? d.measured < d.requests
      : (plan ? d.planUnpriced : d.apiUnpriced) > 0;
    const amount = tokens
      ? formatTokens(d.api) + ' API · ' + formatTokens(d.chatgpt) + ' ChatGPT'
      : missed && !value(d)
        ? '–'
        : format(value(d));
    return (
      shortDate(d.day) + ' · ' + amount + (missed ? t(' · lückenhaft') : '')
    );
  };
  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>
            <h2>{t('Tagesverlauf')}</h2>
          </CardTitle>
          <Select
            items={options}
            value={mode}
            onValueChange={(v) => {
              if (v) {
                setMode(v);
                select(null);
              }
            }}>
            <SelectTrigger
              size="sm"
              aria-label={t('Messgröße')}
              className="max-w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <CardDescription>
          {tokens
            ? t('Eingabe und Ausgabe zusammen, einschließlich Denktokens.')
            : plan
              ? t(
                  'So viel hätten die ChatGPT-Anfragen zum API-Standardpreis gekostet.'
                )
              : t('Geschätzte Kosten der Anfragen über deinen API-Schlüssel.')}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-3">
        {!max ? (
          <p className="py-6 text-sm text-muted-foreground">
            {t('Für diese Auswahl gibt es noch keine Messwerte.')}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm tabular-nums">
              <strong>{label(current)}</strong>
              <span className="text-muted-foreground">
                {t('Höchstwert')} {format(max)}
              </span>
            </div>
            <div className="relative flex h-36 items-end justify-around border-y border-border/70 bg-muted/15">
              <div
                className="absolute inset-x-0 top-1/2 border-t border-dashed border-border"
                aria-hidden="true"
              />
              {series.map((d, i) => (
                <div
                  key={d.day}
                  aria-hidden="true"
                  className={cn(
                    'relative flex h-full min-w-0 flex-1 flex-col-reverse items-center',
                    i === index && 'bg-muted'
                  )}>
                  {tokens ? (
                    <>
                      <div
                        className="w-3/4 max-w-10 bg-chart-1"
                        style={{ height: (100 * d.api) / max + '%' }}
                      />
                      <div
                        className="w-3/4 max-w-10 rounded-t-xs bg-chart-5"
                        style={{ height: (100 * d.chatgpt) / max + '%' }}
                      />
                    </>
                  ) : (
                    <div
                      className={cn(
                        'w-3/4 max-w-10 rounded-t-xs',
                        plan ? 'bg-chart-5' : 'bg-chart-1'
                      )}
                      style={{ height: (100 * value(d)) / max + '%' }}
                    />
                  )}
                </div>
              ))}
              <input
                type="range"
                min={0}
                max={series.length - 1}
                value={index}
                aria-label={t('Tag im Verlauf')}
                aria-valuetext={label(current)}
                onChange={(event) => select(event.currentTarget.valueAsNumber)}
                onPointerMove={(event) => {
                  if (event.pointerType !== 'mouse' || event.buttons) return;
                  const bounds = event.currentTarget.getBoundingClientRect();
                  select(
                    Math.max(
                      0,
                      Math.min(
                        series.length - 1,
                        Math.floor(
                          ((event.clientX - bounds.left) / bounds.width) *
                            series.length
                        )
                      )
                    )
                  );
                }}
                className="absolute inset-0 size-full cursor-crosshair appearance-none bg-transparent outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring [&::-moz-range-thumb]:opacity-0 [&::-webkit-slider-thumb]:opacity-0"
              />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
              {[0, Math.floor((series.length - 1) / 2), series.length - 1].map(
                (i) => (
                  <span key={i}>{shortDate(series[i]!.day)}</span>
                )
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {!plan && (
                <span className="flex items-center gap-1.5">
                  <i className="size-2.5 rounded-xs bg-chart-1" />
                  API
                </span>
              )}
              {(tokens || plan) && (
                <span className="flex items-center gap-1.5">
                  <i className="size-2.5 rounded-xs bg-chart-5" />
                  ChatGPT
                </span>
              )}
              <span>{t('Tag per Maus, Wischen oder Pfeiltasten wählen')}</span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
