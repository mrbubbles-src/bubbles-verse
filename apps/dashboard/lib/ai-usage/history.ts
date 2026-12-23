import type { UsageMeasurement, UsageSource } from '@bubbles/ai/usage';

type Activity = { day: string; app: string; feature: string };
export type RecentUsage = UsageMeasurement & Activity & { time: string };
export type DailyUsage = Activity & {
  model: string;
  source: UsageSource;
  requests: number;
  successes: number;
  measured: number;
  priced: number;
  cacheReports: number;
  writeReports: number;
  reasoningReports: number;
  input: number | null;
  output: number | null;
  cached: number | null;
  writes: number | null;
  reasoning: number | null;
  nanoUsd: number | null;
};
export type UsageHistory = {
  today: string;
  days: DailyUsage[];
  recent: RecentUsage[];
};

function formatUsage(locale: string) {
  const english = locale === 'en-GB';
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });
  const dollars = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 9,
  });
  const integers = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  return {
    formatCost: (nanoUsd: number | null) =>
      nanoUsd === null
        ? '–'
        : english
          ? '$' + dollars.format(nanoUsd / 1e9)
          : dollars.format(nanoUsd / 1e9) + ' $',
    formatTokens: (value: number | null) =>
      value === null ? '–' : integers.format(value),
    shortDate: (day: string) =>
      day.slice(8, 10) +
      (english ? '/' : '.') +
      day.slice(5, 7) +
      (english ? '' : '.'),
    date: (value: string) =>
      dateFormatter.format(new Date(value + 'T00:00:00Z')),
    dollars: (value: number) =>
      String(value / 1e9).replace('.', english ? '.' : ','),
  };
}
export const usageFormats = {
  de: formatUsage('de-DE'),
  en: formatUsage('en-GB'),
};
export const { formatCost, formatTokens, shortDate } = usageFormats.de;
export const sourceName = (source: UsageSource) =>
  source === 'api' ? 'API' : 'ChatGPT';
const featureNames = new Map([
  ['project-texts', 'Projekttexte'],
  ['translate-project', 'Projekte übersetzen'],
  ['translate-home', 'Startseite übersetzen'],
  ['translate-career', 'Werdegang übersetzen'],
  ['translate-mascot', 'Maskottchen übersetzen'],
]);
export const featureName = (row: Pick<Activity, 'app' | 'feature'>) =>
  row.app === 'dashboard' && featureNames.has(row.feature)
    ? 'Dashboard · ' + featureNames.get(row.feature)
    : row.app + ' · ' + row.feature;

export const modelName = (model: string) =>
  model.replace(
    /^gpt-(\d+(?:\.\d+)?)-([a-z])/,
    (_, version: string, first: string) =>
      'GPT-' + version + ' ' + first.toUpperCase()
  );

function totals() {
  return {
    requests: 0,
    successes: 0,
    measured: 0,
    priced: 0,
    cacheReports: 0,
    writeReports: 0,
    reasoningReports: 0,
    nanoUsd: 0,
    input: 0,
    output: 0,
    cached: 0,
    writes: 0,
    reasoning: 0,
  };
}

type Totals = ReturnType<typeof totals>;

const metrics = Object.keys(totals()) as (keyof Totals)[];

function add(total: Totals, row: DailyUsage) {
  for (const key of metrics) total[key] += row[key] ?? 0;
}

/** Inclusive Berlin calendar days. Using date-only UTC arithmetic avoids 23/25-hour days. */
export function summarize(history: UsageHistory, days: 7 | 30 | 90) {
  const end = Date.parse(history.today + 'T00:00:00Z');
  const series = Array.from({ length: days }, (_, index) => ({
    day: new Date(end - (days - 1 - index) * 86400000)
      .toISOString()
      .slice(0, 10),
    api: 0,
    chatgpt: 0,
    requests: 0,
    measured: 0,
    apiCost: 0,
    planCost: 0,
    apiUnpriced: 0,
    planUnpriced: 0,
  }));
  const byDay = new Map(series.map((item) => [item.day, item]));
  const total = totals();
  const sources = { api: totals(), chatgpt: totals() };
  const groups = new Map<
    string,
    Totals & { label: string; model: string; source: UsageSource }
  >();
  for (const row of history.days) {
    const daily = byDay.get(row.day);
    if (!daily) continue;
    daily[row.source] += (row.input ?? 0) + (row.output ?? 0);
    daily[row.source === 'api' ? 'apiCost' : 'planCost'] += row.nanoUsd ?? 0;
    daily[row.source === 'api' ? 'apiUnpriced' : 'planUnpriced'] +=
      row.requests - row.priced;
    daily.requests += row.requests;
    daily.measured += row.measured;
    add(total, row);
    add(sources[row.source], row);
    const key = [row.app, row.feature, row.source, row.model].join('/');
    const group = groups.get(key) ?? {
      ...totals(),
      label: featureName(row),
      model: row.model,
      source: row.source,
    };
    add(group, row);
    groups.set(key, group);
  }
  return {
    total,
    sources,
    series,
    groups: Array.from(groups.values()).sort((a, b) => b.requests - a.requests),
    recent: history.recent.filter((row) => byDay.has(row.day)),
  };
}

/** Include rejected/failed calls in cost per usable result. Never extrapolate missing prices. */
export function projectBudget(group: Totals, cents: number) {
  if (
    !Number.isSafeInteger(cents) ||
    cents < 1 ||
    !group.successes ||
    group.priced !== group.requests ||
    group.nanoUsd <= 0
  )
    return null;
  const average = group.nanoUsd / group.successes;
  return { average, results: Math.floor((cents * 1e7) / average) };
}
