import { z } from 'zod';

import type { ReasoningEffort } from './models';

export type UsageSource = 'chatgpt' | 'api';
export type UsageOutcome = 'success' | 'rejected' | 'incomplete' | 'failed';
export type UsageContext = {
  source: UsageSource;
  model: string;
  effort?: ReasoningEffort;
};
export type UsageMeasurement = {
  source: UsageSource;
  model: string;
  effort: ReasoningEffort | 'default';
  outcome: UsageOutcome;
  input: number | null;
  output: number | null;
  cached: number | null;
  write30m: number | null;
  write12h: number | null;
  reasoning: number | null;
  nanoUsd: number | null;
};
export type UsageReceipt = UsageMeasurement & { saved: boolean };

// Integer nanodollars per token, short context, standard text rates.
// https://developers.openai.com/api/docs/pricing
export const pricingDate = '2026-12-22';
const rates = new Map<
  string,
  readonly [input: number, output: number, read: number]
>([
  ['gpt-6-luna', [100, 500, 10]],
  ['gpt-6.1-terra', [1000, 5000, 50]],
  ['gpt-6-sol', [2000, 10000, 200]],
  ['gpt-6.1-sol', [2000, 10000, 100]],
  ['gpt-6.2-sol', [2000, 10000, 100]],
  ['gpt-6-astra', [10000, 50000, 1000]],
  ['gpt-6.2-astra', [8000, 40000, 400]],
  ['gpt-6.3-astra', [8000, 40000, 400]],
]);

const count = z.int().min(0).max(2147483647);
const tokens = z.object({
  input_tokens: count,
  output_tokens: count,
  total_tokens: count.optional(),
  input_tokens_details: z
    .object({
      cached_tokens: count.optional(),
      cache_write_tokens: count.optional(),
      cache_write_tokens_details: z
        .object({
          ttl_30m_tokens: count,
          ttl_12h_tokens: count,
        })
        .nullish(),
    })
    .nullish(),
  output_tokens_details: z
    .object({ reasoning_tokens: count.optional() })
    .nullish(),
});

type ProviderSummary = {
  usage?: unknown;
  model?: string;
  service_tier?: string | null;
};

/** A missing counter is unknown. A response never supplies the owner or billing source. */
export function measureUsage(
  context: UsageContext,
  outcome: UsageOutcome,
  response?: ProviderSummary
): UsageMeasurement {
  const name = response?.model || context.model;
  const model = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(name)
    ? name
    : 'unknown';
  const unavailable: UsageMeasurement = {
    source: context.source,
    model,
    effort: context.effort ?? 'default',
    outcome,
    input: null,
    output: null,
    cached: null,
    write30m: null,
    write12h: null,
    reasoning: null,
    nanoUsd: null,
  };
  const usage = tokens.safeParse(response?.usage);
  if (!usage.success) return unavailable;
  const {
    input_tokens: input,
    output_tokens: output,
    input_tokens_details: details,
    output_tokens_details,
    total_tokens,
  } = usage.data;
  const cached = details?.cached_tokens ?? null;
  const reasoning = output_tokens_details?.reasoning_tokens ?? null;
  const writes = details?.cache_write_tokens_details;
  // This integration never opts into 12h retention. Older responses can report
  // a single total. Below the supported models' minimum cache length there are no writes.
  const write30m =
    writes?.ttl_30m_tokens ??
    details?.cache_write_tokens ??
    (input < 1024 ? 0 : null);
  const write12h = writes?.ttl_12h_tokens ?? (write30m === null ? null : 0);
  if (
    (total_tokens !== undefined && total_tokens !== input + output) ||
    (reasoning ?? 0) > output ||
    (cached ?? 0) + (write30m ?? 0) + (write12h ?? 0) > input ||
    (writes &&
      details?.cache_write_tokens !== undefined &&
      details.cache_write_tokens !==
        writes.ttl_30m_tokens + writes.ttl_12h_tokens)
  )
    return unavailable;

  const result = {
    ...unavailable,
    input,
    output,
    cached,
    write30m,
    write12h,
    reasoning,
  };
  const rate = rates.get(model.replace(/-\d{4}-\d{2}-\d{2}$/, ''));
  if (!rate || cached === null || write30m === null || write12h === null)
    return result;
  // A plan request gets a standard API comparison, never a charge.
  if (
    context.source === 'api' &&
    response?.service_tier &&
    !['default', 'standard'].includes(response.service_tier)
  )
    return result;

  const [base, generated, read] = rate;
  const long = input > 272000;
  // Cache reads and writes replace ordinary input. Reasoning is already part of output.
  const ordinary = input - cached - write30m - write12h;
  const prompt =
    base * (ordinary + 1.25 * write30m + 2.5 * write12h) + read * cached;
  const nanoUsd =
    prompt * (long ? 2 : 1) + output * generated * (long ? 1.5 : 1);
  return { ...result, nanoUsd };
}
