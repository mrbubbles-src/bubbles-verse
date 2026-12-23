'use client';

import type { Allowance, Plan } from '@/lib/ai-usage/allowance';
import type { UsageHistory } from '@/lib/ai-usage/history';

import {
  billingPeriod,
  estimateBalance,
  parseAllowance,
  parseMoney,
} from '@/lib/ai-usage/allowance';
import { usageFormats } from '@/lib/ai-usage/history';

import { useState, useSyncExternalStore } from 'react';

import { HelpTip } from '@bubbles/ui/components/text-hint';
import { Button } from '@bubbles/ui/shadcn/button';
import { Field, FieldLabel } from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import { Progress } from '@bubbles/ui/shadcn/progress';
import { z } from 'zod';

import { useCopy } from '@/i18n/client';

const storageKey = 'dashboard:api-credit-plan:1';
const money = z.number().int().min(0).max(1e14);
const settings = z.object({
  amount: money.positive(),
  renewal: z.number().int().min(1).max(31),
  adjustment: z.object({ start: z.iso.date(), amount: money }).optional(),
});
function load() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}
function subscribe(update: () => void) {
  window.addEventListener('storage', update);
  window.addEventListener(storageKey, update);
  return () => {
    window.removeEventListener('storage', update);
    window.removeEventListener(storageKey, update);
  };
}
function savedPlan(value: string | null) {
  if (!value) return;
  try {
    return settings.safeParse(JSON.parse(value)).data;
  } catch {
    return;
  }
}

function EditPlan({
  plan,
  today,
  finish,
}: {
  plan?: Plan;
  today: string;
  finish: (plan?: Plan) => void;
}) {
  const { t, language } = useCopy();
  const { date, dollars } = usageFormats[language];

  const [amount, setAmount] = useState(plan ? dollars(plan.amount) : '');
  const [day, setDay] = useState(plan ? String(plan.renewal) : '');
  const [extra, setExtra] = useState(() =>
    plan?.adjustment &&
    plan.adjustment.start === billingPeriod(today, plan.renewal).start
      ? dollars(plan.adjustment.amount)
      : '0'
  );
  const config = parseAllowance(amount, day);
  const external = parseMoney(extra || '0');
  const start = config ? billingPeriod(today, config.renewal).start : undefined;
  return (
    <form
      className="space-y-3 border-t pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (config && start && external !== null)
          finish({ ...config, adjustment: { start, amount: external } });
      }}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field className="gap-1">
          <FieldLabel htmlFor="plan-amount">
            {t('Planbudget in US-Dollar')}
          </FieldLabel>
          <Input
            id="plan-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field className="gap-1">
          <FieldLabel htmlFor="plan-day">
            {t('Monatlicher Stichtag')}
          </FieldLabel>
          <Input
            id="plan-day"
            type="number"
            min={1}
            max={31}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </Field>
        <Field className="gap-1">
          <FieldLabel htmlFor="plan-extra">
            {t('Sonstiger API-Verbrauch in US-Dollar')}
          </FieldLabel>
          <Input
            id="plan-extra"
            inputMode="decimal"
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
          />
        </Field>
      </div>
      <p className="text-sm text-muted-foreground">
        {t(
          'Änderungen bleiben in diesem Browser. Trage unter „Sonstiger API-Verbrauch“ nur Ausgaben außerhalb des Verlaufs{0} ein. Dieser Betrag beginnt am Stichtag wieder bei null.',
          start ? t(' seit dem {0}', date(start)) : ''
        )}
      </p>
      {(!config || external === null) && (
        <p role="alert" className="text-sm">
          {t(
            'Gib ein positives Budget, einen Tag von 1 bis 31 und gültige Beträge mit bis zu sechs Nachkommastellen ein.'
          )}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!config || external === null} size="sm">
          {t('Übernehmen')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => finish()}>
          {t('Abbrechen')}
        </Button>
      </div>
    </form>
  );
}

export function CreditBalance({
  history,
  initial,
}: {
  history: UsageHistory;
  initial?: Allowance;
}) {
  const { t, language } = useCopy();
  const { date, formatCost } = usageFormats[language];

  const stored = useSyncExternalStore(subscribe, load, () => null);
  const [temporary, setTemporary] = useState<Plan>();
  const [editing, edit] = useState(false);
  const plan = temporary ?? savedPlan(stored) ?? initial;
  const balance = plan && estimateBalance(history, plan);
  function finish(next?: Plan) {
    if (next) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
        window.dispatchEvent(new Event(storageKey));
        setTemporary(undefined);
      } catch {
        setTemporary(next);
      }
    }
    edit(false);
  }
  return (
    <section
      aria-labelledby="usage-credits"
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/70 bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <h2 id="usage-credits" className="text-lg font-semibold">
            {t('API-Planbudget')}
          </h2>
          <HelpTip label={t('Berechnung erklären')}>
            {t(
              'Vom Planbudget ziehe ich die geschätzten API-Kosten im Verlauf und deinen Nachtrag ab. Der Stichtag beginnt um Mitternacht in Berlin. Bei kurzen Monaten gilt der letzte Tag. Die ChatGPT-Nutzung zählt separat.'
            )}
          </HelpTip>
        </div>
        {!editing && (
          <Button
            variant="outline"
            type="button"
            size="sm"
            onClick={() => edit(true)}>
            {plan ? t('Budget anpassen') : t('Budget festlegen')}
          </Button>
        )}
      </div>
      {balance && plan ? (
        <>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 tabular-nums">
            <div>
              <div className="text-sm text-muted-foreground">
                {t('Geschätzter Rest')}
              </div>
              <p className="flex flex-wrap items-baseline gap-x-2">
                <strong className="text-2xl font-semibold wrap-anywhere sm:text-3xl">
                  {balance.remaining === null
                    ? t('Unbekannt')
                    : formatCost(balance.remaining)}
                </strong>
                <span>
                  {t('von')} {formatCost(plan.amount)}
                </span>
              </p>
            </div>
            <div className="text-sm leading-6">
              <div>
                {t('Erfasst seit')} {date(balance.start)} ·{' '}
                {formatCost(balance.cost)}
              </div>
              {balance.external > 0 && (
                <div>
                  {t('Nachgetragen ·')} {formatCost(balance.external)}
                </div>
              )}
              <div className="text-muted-foreground">
                {t('Nächster Stichtag am')} {date(balance.next)}
              </div>
            </div>
          </div>
          {balance.remaining !== null ? (
            <Progress
              value={(balance.remaining / plan.amount) * 100}
              aria-label={t('Anteil des verbleibenden API-Planbudgets')}
            />
          ) : (
            <p className="text-sm">
              {balance.unknown === 1
                ? t(
                    'Für {0} Anfrage fehlt der Preis. Der erfasste Betrag enthält nur bekannte Kosten.',
                    balance.unknown
                  )
                : t(
                    'Für {0} Anfragen fehlt der Preis. Der erfasste Betrag enthält nur bekannte Kosten.',
                    balance.unknown
                  )}
            </p>
          )}
          {balance.over > 0 && (
            <p className="text-sm font-medium">
              {t(
                'Das Budget ist um mindestens {0} überschritten.',
                formatCost(balance.over)
              )}
            </p>
          )}
        </>
      ) : (
        <p className="text-sm">
          {t(
            'Lege Betrag und Stichtag fest, um den geschätzten Rest zu sehen.'
          )}
        </p>
      )}
      <p className="text-sm leading-relaxed text-muted-foreground">
        {t(
          'Schätzung aus deinem Verlauf und deinen Angaben. Das Budget stoppt keine Anfragen.'
        )}{' '}
        <a
          className="underline underline-offset-4"
          href="https://platform.openai.com/settings/organization/billing/credit-grants"
          rel="noopener noreferrer"
          target="_blank">
          {t('Guthaben bei OpenAI prüfen')}
        </a>
      </p>
      {temporary && (
        <p role="alert">
          {t(
            'Browserspeicher nicht verfügbar. Die Änderung gilt nur bis zum Neuladen.'
          )}
        </p>
      )}
      {editing && (
        <EditPlan plan={plan} today={history.today} finish={finish} />
      )}
    </section>
  );
}
