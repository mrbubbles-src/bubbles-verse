'use client';

import type { Allowance } from '@/lib/ai-usage/allowance';
import type { RecentUsage, UsageHistory } from '@/lib/ai-usage/history';

import {
  featureName,
  formatCost,
  formatTokens,
  modelName,
  projectBudget,
  shortDate,
  sourceName,
  summarize,
} from '@/lib/ai-usage/history';

import { useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { ArrowUpRight01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import { Badge } from '@bubbles/ui/shadcn/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';
import { Field, FieldLabel } from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@bubbles/ui/shadcn/tabs';

import Orbit from '@/public/images/icon/bubbles-verse-dashboard-icon.webp';
import { CreditBalance } from './credit-balance';
import { UsageTrend } from './trend';

type Report = ReturnType<typeof summarize>;
const periods = [7, 30, 90] as const;
const outcomes = {
  success: 'Verwendbar',
  rejected: 'Text verworfen',
  incomplete: 'Unvollständig',
  failed: 'Fehlgeschlagen',
};
const levels = {
  default: 'Modellstandard',
  none: 'Aus',
  minimal: 'Minimal',
  low: 'Niedrig',
  medium: 'Mittel',
  high: 'Hoch',
  xhigh: 'Sehr hoch',
  max: 'Maximal',
};

function AccountLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      className="inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"
      href={href}
      target="_blank"
      rel="noopener noreferrer">
      {children}
      <HugeiconsIcon
        icon={ArrowUpRight01Icon}
        className="size-4"
        aria-hidden="true"
      />
    </a>
  );
}

function Summary({ data }: { data: Report }) {
  const { sources, total } = data;
  return (
    <dl className="grid gap-5 border-y border-border/75 py-5 sm:grid-cols-3">
      <div className="flex flex-col gap-1">
        <dt className="text-sm text-muted-foreground">Anfragen</dt>
        <dd className="text-3xl font-semibold tabular-nums">
          {formatTokens(total.requests)}
        </dd>
        <dd className="text-sm text-muted-foreground">
          {formatTokens(total.successes)} mit verwendbarem Ergebnis
        </dd>
      </div>
      {(['api', 'chatgpt'] as const).map((source) => {
        const row = sources[source];
        return (
          <div key={source} className="flex min-w-0 flex-col gap-1">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <span
                className={
                  source === 'api'
                    ? 'size-2 rounded-full bg-chart-1'
                    : 'size-2 rounded-full bg-chart-5'
                }
              />
              {source === 'api'
                ? 'API-Kosten · geschätzt'
                : 'ChatGPT · API-Vergleich'}
            </dt>
            <dd className="text-2xl font-semibold wrap-anywhere tabular-nums sm:text-3xl">
              {row.priced ? formatCost(row.nanoUsd) : '–'}
            </dd>
            <dd className="text-sm text-muted-foreground">
              {row.requests === 0
                ? 'Keine Anfragen'
                : row.priced !== row.requests
                  ? row.priced + ' von ' + row.requests + ' mit Preis'
                  : source === 'api'
                    ? 'Vor Verrechnung mit Gutschriften'
                    : 'Kein Abzug vom API-Guthaben'}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function Budget({ groups }: { groups: Report['groups'] }) {
  const [amount, setAmount] = useState('3');
  const cents = /^\d{1,5}([.,]\d{1,2})?$/.test(amount)
    ? Math.round(Number(amount.replace(',', '.')) * 100)
    : 0;
  return (
    <section
      className="flex min-w-0 flex-col gap-3"
      aria-labelledby="usage-projection">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-prose flex-col gap-1">
          <h2 className="text-xl font-semibold" id="usage-projection">
            Wie weit reicht dein Budget?
          </h2>
          <p className="text-sm text-muted-foreground">
            Hochrechnung je Funktion und Modell anhand deiner bisherigen
            Anfragen. Kosten für Fehlversuche zählen mit. Das Rechenbeispiel
            vergibt kein Guthaben.
          </p>
        </div>
        <Field className="max-w-40 gap-1" data-invalid={!cents || undefined}>
          <FieldLabel htmlFor="estimate-usd">Budget in US-Dollar</FieldLabel>
          <Input
            inputMode="decimal"
            id="estimate-usd"
            value={amount}
            aria-invalid={!cents}
            onChange={(event) => setAmount(event.target.value)}
          />
        </Field>
      </div>
      {!cents && (
        <p role="alert" className="text-sm">
          Gib einen positiven Betrag mit höchstens zwei Nachkommastellen ein.
        </p>
      )}
      <ul className="divide-y divide-border" aria-live="polite">
        {groups.map((g) => {
          const est = projectBudget(g, cents);
          return (
            <li
              key={[g.label, g.model, g.source].join('/')}
              className="grid min-w-0 items-center gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="flex min-w-0 flex-col gap-1">
                <h3 className="flex flex-wrap items-center gap-2 font-medium">
                  {g.label}
                  <Badge variant="secondary">{sourceName(g.source)}</Badge>
                </h3>
                <p className="text-sm wrap-anywhere text-muted-foreground">
                  {modelName(g.model)} · {g.successes} von {g.requests}{' '}
                  verwendbar · {g.priced ? formatCost(g.nanoUsd) : '–'}{' '}
                  {g.source === 'api' ? 'geschätzt' : 'im Vergleich'}
                </p>
              </div>
              <div className="max-w-72 tabular-nums sm:text-right">
                {est ? (
                  <>
                    <strong className="text-lg">
                      ≈ {formatTokens(est.results)}{' '}
                      {est.results === 1 ? 'Ergebnis' : 'Ergebnisse'}
                    </strong>
                    <p className="text-sm text-muted-foreground">
                      Ø {formatCost(est.average)} pro Ergebnis
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {cents ? 'Noch keine vollständige Kostengrundlage.' : '–'}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Recent({ recent }: { recent: RecentUsage[] }) {
  return (
    <section aria-labelledby="recent-usage" className="flex flex-col gap-3">
      <h2 id="recent-usage" className="text-xl font-semibold">
        Letzte Anfragen
      </h2>
      <ul className="divide-y divide-border">
        {recent.map((r, i) => (
          <li key={r.day + r.time + i} className="min-w-0 py-3">
            <details>
              <summary className="cursor-pointer rounded-sm text-sm focus-visible:outline-2 focus-visible:outline-ring">
                <span className="inline-flex max-w-full flex-wrap gap-x-3 gap-y-1 align-top">
                  <span className="tabular-nums">
                    {shortDate(r.day)} {r.time}
                  </span>
                  <span className="font-medium wrap-anywhere">
                    {modelName(r.model)} · {sourceName(r.source)}
                  </span>
                  <span className="text-muted-foreground">
                    {outcomes[r.outcome]}
                  </span>
                  <span className="tabular-nums">
                    {r.source === 'api' ? 'Schätzung' : 'Vergleich'}{' '}
                    {formatCost(r.nanoUsd)}
                  </span>
                </span>
              </summary>
              <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground tabular-nums">
                <p>
                  {featureName(r)} · Denkstufe {levels[r.effort]}
                </p>
                <p>
                  Eingabe {formatTokens(r.input)} · Ausgabe{' '}
                  {formatTokens(r.output)} · davon Denken{' '}
                  {formatTokens(r.reasoning)}
                </p>
                <p>
                  Cache gelesen {formatTokens(r.cached)} · geschrieben für 30
                  Min. {formatTokens(r.write30m)} · für 12 Std.{' '}
                  {formatTokens(r.write12h)}
                </p>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReportBody({ data }: { data: Report }) {
  const { total } = data;
  return (
    <div className="flex min-w-0 flex-col gap-7">
      <Summary data={data} />
      {!total.requests ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Hier beginnt dein Verlauf</h2>
            </CardTitle>
            <CardDescription>
              In diesem Zeitraum hast du noch keine erfassten KI-Anfragen. Wenn
              du dir Projekttexte vorschlagen lässt, siehst du hier den
              Verbrauch beider Sprachen zusammen.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              className="font-medium underline underline-offset-4"
              href="/website/project-texts">
              Zu den Projekten
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          {total.priced < total.requests && (
            <p role="status" className="text-sm text-muted-foreground">
              Für {total.requests - total.priced} von {total.requests} Anfragen
              fehlen Tokenzahlen oder Preise. Die Summen enthalten nur bekannte
              Werte.
            </p>
          )}
          <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
            <UsageTrend series={data.series} />
            <div className="flex flex-col gap-4 py-1 xl:px-4">
              <h2 className="font-semibold">Tokenaufteilung</h2>
              <dl className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 text-sm tabular-nums">
                <dt>Eingabe</dt>
                <dd className="text-right font-medium">
                  {formatTokens(total.measured ? total.input : null)}
                </dd>
                <dt className="text-muted-foreground">davon Cache gelesen</dt>
                <dd className="text-right">
                  {formatTokens(total.cacheReports ? total.cached : null)}
                </dd>
                <dt className="text-muted-foreground">davon geschrieben</dt>
                <dd className="text-right">
                  {formatTokens(total.writeReports ? total.writes : null)}
                </dd>
                <dt className="mt-3">Ausgabe</dt>
                <dd className="mt-3 text-right font-medium">
                  {formatTokens(total.measured ? total.output : null)}
                </dd>
                <dt className="text-muted-foreground">davon Denken</dt>
                <dd className="text-right">
                  {formatTokens(
                    total.reasoningReports ? total.reasoning : null
                  )}
                </dd>
              </dl>
              <p className="text-xs text-muted-foreground">
                Cache- und Denktokens sind in den Summen enthalten. Teilwerte
                zeigen nur gemeldete Tokens. Ein Strich bedeutet, dass ein Wert
                fehlt.
              </p>
            </div>
          </div>
          <Budget groups={data.groups} />
          <Recent recent={data.recent} />
        </>
      )}
    </div>
  );
}

export function UsageOverview({
  history,
  allowance,
}: {
  history: UsageHistory;
  allowance?: Allowance;
}) {
  return (
    <section className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6">
      <header className="flex items-center gap-3 sm:gap-5">
        <Image
          src={Orbit}
          alt=""
          unoptimized
          className="size-14 shrink-0 object-contain sm:size-20"
        />
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            KI-Verbrauch
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Deine Anfragen nach App, Aufgabe und Modell. Zeiten in Berlin.
          </p>
        </div>
      </header>
      <CreditBalance history={history} initial={allowance} />
      <Tabs defaultValue={30} className="min-w-0 gap-4">
        <TabsList aria-label="Zeitraum">
          {periods.map((n) => (
            <TabsTrigger key={n} value={n}>
              {n} Tage
            </TabsTrigger>
          ))}
        </TabsList>
        {periods.map((n) => (
          <TabsContent key={n} value={n} className="min-w-0">
            <ReportBody data={summarize(history, n)} />
          </TabsContent>
        ))}
      </Tabs>
      <footer className="flex flex-col gap-3 border-t border-border pt-5 text-sm text-muted-foreground">
        <h2 className="font-semibold text-foreground">
          Kontingente bei OpenAI
        </h2>
        <p className="max-w-3xl">
          Die Schätzungen beruhen auf den gemeldeten Tokens und den
          Standardpreisen zum Anfragezeitpunkt. Deinen aktuellen Kontostand und
          das verbleibende Wochenlimit siehst du bei OpenAI.
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-foreground">
          <AccountLink href="https://chatgpt.com/settings/usage">
            ChatGPT und Orbit
          </AccountLink>
          <AccountLink href="https://platform.openai.com/settings/organization/billing/credit-grants">
            API-Guthaben
          </AccountLink>
          <AccountLink href="https://developers.openai.com/api/docs/pricing">
            Preise
          </AccountLink>
        </div>
        <p>
          Gespeichert werden nur Nutzungsdaten, keine Eingabetexte oder
          Antworten. Nur du siehst diesen Verlauf im Dashboard.
        </p>
      </footer>
    </section>
  );
}
