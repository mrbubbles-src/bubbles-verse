// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { measureUsage } from '../src/usage';

const owner = { source: 'api', model: 'gpt-6-luna' } as const;

function measured(input = 1000, output = 500) {
  return {
    input_tokens: input,
    output_tokens: output,
    total_tokens: input + output,
    input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 },
    output_tokens_details: { reasoning_tokens: 120 },
  };
}

describe('usage estimates from Responses API terminal events', () => {
  it.each([
    ['gpt-6-luna', 350000, 8571],
    ['gpt-6.2-sol', 7000000, 428],
    ['gpt-6.3-astra', 28000000, 107],
    ['gpt-6-luna-2026-12-01', 350000, 8571],
  ] as const)(
    'prices a short %s request with reasoning counted only once',
    (model, nanoUsd, requests) => {
      const value = measureUsage(owner, 'success', {
        usage: measured(),
        model,
      });
      expect(value).toMatchObject({ model, nanoUsd, reasoning: 120 });
      expect(Math.floor(3e9 / value.nanoUsd!)).toBe(requests);
    }
  );

  it('distinguishes reads, both write lifetimes and ordinary input without double charging', () => {
    const usage = {
      ...measured(12000),
      input_tokens_details: {
        cached_tokens: 4000,
        cache_write_tokens: 7000,
        cache_write_tokens_details: {
          ttl_30m_tokens: 6000,
          ttl_12h_tokens: 1000,
        },
      },
    };
    const v = measureUsage(owner, 'rejected', { usage });
    expect(v.nanoUsd).toBe(
      1000 * 100 + 4000 * 10 + 6000 * 125 + 1000 * 250 + 500 * 500
    );
    expect(v).toMatchObject({
      cached: 4000,
      write30m: 6000,
      write12h: 1000,
      outcome: 'rejected',
    });
  });

  it('uses the entire prompt including cached tokens for the long context boundary', () => {
    const first = measureUsage(owner, 'success', { usage: measured(272000) });
    expect(first.nanoUsd).toBe(272000 * 100 + 500 * 500);
    const usage = {
      ...measured(272001),
      input_tokens_details: { cached_tokens: 1000, cache_write_tokens: 1000 },
    };
    expect(measureUsage(owner, 'success', { usage }).nanoUsd).toBe(
      (270001 * 100 + 1000 * 10 + 1000 * 125) * 2 + 500 * 750
    );
  });

  it('does not silently treat missing or contradictory counters as free', () => {
    for (const usage of [
      undefined,
      { ...measured(), input_tokens: -30 },
      { ...measured(), output_tokens_details: { reasoning_tokens: 99999 } },
      { ...measured(), total_tokens: 120 },
      {
        ...measured(),
        input_tokens_details: { cached_tokens: 999, cache_write_tokens: 2 },
      },
      {
        ...measured(),
        input_tokens_details: {
          cached_tokens: 0,
          cache_write_tokens: 0,
          cache_write_tokens_details: { ttl_30m_tokens: 0, ttl_12h_tokens: 50 },
        },
      },
    ]) {
      expect(measureUsage(owner, 'failed', { usage })).toMatchObject({
        input: null,
        output: null,
        nanoUsd: null,
      });
    }
    const partial = measureUsage(owner, 'incomplete', {
      usage: { input_tokens: 3000, output_tokens: 12 },
    });
    expect(partial).toMatchObject({
      input: 3000,
      output: 12,
      reasoning: null,
      nanoUsd: null,
    });
  });

  it('allows standard comparisons for plan usage but skips unsupported rates', () => {
    const usage = measured();
    expect(
      measureUsage(owner, 'success', { usage, service_tier: 'priority' })
        .nanoUsd
    ).toBeNull();
    expect(
      measureUsage({ ...owner, source: 'chatgpt' }, 'success', {
        usage,
        service_tier: 'priority',
      }).nanoUsd
    ).toBe(350000);
    expect(
      measureUsage(owner, 'success', { usage, model: 'other' }).nanoUsd
    ).toBeNull();
    expect(
      measureUsage(owner, 'success', { usage, model: 'my secret? bad' }).model
    ).toBe('unknown');
  });
});
