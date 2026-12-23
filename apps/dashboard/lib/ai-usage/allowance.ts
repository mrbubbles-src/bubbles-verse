import type { UsageHistory } from './history';

export type Allowance = { amount: number; renewal: number };
export type Plan = Allowance & {
  adjustment?: { start: string; amount: number };
};

export function parseMoney(value: string) {
  if (!/^\d{1,5}([.,]\d{1,6})?$/.test(value.trim())) return null;
  return Math.round(Number(value.trim().replace(',', '.')) * 1e9);
}

export function parseAllowance(
  amount: string,
  renewal: string
): Allowance | undefined {
  const nano = parseMoney(amount);
  if (!nano || !/^\d{1,2}$/.test(renewal) || +renewal < 1 || +renewal > 31)
    return;
  return { amount: nano, renewal: +renewal };
}

// Start on the last day of a short month without shifting the following anchor.
export function billingPeriod(today: string, renewal: number) {
  const date = new Date(today + 'T00:00:00Z');
  function anchor(offset: number) {
    const year = date.getUTCFullYear(),
      month = date.getUTCMonth() + offset;
    const end = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(end, renewal)))
      .toISOString()
      .slice(0, 10);
  }
  const current = anchor(0);
  return current <= today
    ? { start: current, next: anchor(1) }
    : { start: anchor(-1), next: current };
}

/** Only count recorded API attempts. No deduction for ChatGPT price comparisons. */
export function estimateBalance(history: UsageHistory, plan: Plan) {
  const period = billingPeriod(history.today, plan.renewal);
  let cost = 0,
    unknown = 0;
  for (const row of history.days) {
    if (
      row.source !== 'api' ||
      row.day < period.start ||
      row.day > history.today
    )
      continue;
    unknown += row.requests - (row.nanoUsd === null ? 0 : row.priced);
    cost += row.nanoUsd ?? 0;
  }
  const external =
    plan.adjustment?.start === period.start ? plan.adjustment.amount : 0;
  const difference = plan.amount - cost - external;
  return {
    ...period,
    cost,
    unknown,
    external,
    remaining: unknown ? null : Math.max(0, difference),
    over: Math.max(0, -difference),
  };
}
