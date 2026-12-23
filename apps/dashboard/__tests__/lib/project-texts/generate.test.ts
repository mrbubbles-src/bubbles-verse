// @vitest-environment node

import { generateProjectTexts } from '@/lib/project-texts/generate';
import { translateCopy } from '@/lib/project-texts/translate';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const input = {
  source: 'api',
  action: 'suggest',
  effort: 'low',
  notes: 'Kurze Spaziergänge zählen auch.',
  model: 'small',
  title: 'It Counts',
} as const;
const pair = {
  de: {
    featuredDescription: 'Ich zähle auch den Spaziergang zum Bäcker.',
    shortDescription: 'Auch kleine Schritte zählen.',
  },
  en: {
    featuredDescription: 'I count my walks to the bakery, too.',
    shortDescription: 'Small steps count, too.',
  },
};
const rawPair = {
  de: [pair.de.featuredDescription, pair.de.shortDescription],
  en: [pair.en.featuredDescription, pair.en.shortDescription],
};
const call = vi.fn();

const usage = {
  input_tokens: 1000,
  input_tokens_details: { cached_tokens: 0 },
  output_tokens: 500,
  output_tokens_details: { reasoning_tokens: 120 },
  total_tokens: 1500,
};
function stream(raw: string, end = 'response.completed') {
  const event = (type: string, extra: Record<string, unknown>) =>
    'event: ' + type + '\ndata: ' + JSON.stringify({ type, ...extra }) + '\n\n';
  const data =
    event('response.output_text.delta', { delta: raw.slice(0, 10) }) +
    event('response.output_text.delta', { delta: raw.slice(10) }) +
    (end
      ? event(end, {
          response: { usage, model: 'gpt-6-luna', id: 'never-store-this' },
        })
      : '');
  return new Response(data, {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

beforeEach(() => {
  vi.stubGlobal('fetch', call.mockReset());
  vi.stubEnv('OPENAI_BASE_URL', 'https://unrelated.invalid/');
  vi.stubEnv('OPENAI_API_KEY', 'must-not-use');
  vi.stubEnv('OPENAI_ORG_ID', 'unrelated-org');
  vi.stubEnv('OPENAI_PROJECT_ID', 'unrelated-project');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('website translations', () => {
  const source = {
    from: 'en',
    topic: 'project',
    fields: { shortDescription: '{mascot} tracks my steps.' },
    mentionLength: 10,
  } as const;
  const translated = { shortDescription: '{mascot} zählt meine Schritte.' };
  it.each(['api', 'chatgpt'] as const)(
    'uses only selected fields with %s and enforces the marker',
    async (provider) => {
      call.mockResolvedValue(stream(JSON.stringify(translated)));
      const request = {
        source: provider,
        action: 'translate',
        model: 'small',
        content: source,
        otherDraft: 'do not send this',
      } as const;
      const response = await translateCopy(
        request,
        'credential',
        new AbortController().signal
      );
      expect(response.result).toEqual(translated);
      expect(response.usage.outcome).toBe('success');
      expect(call).toHaveBeenCalledTimes(1);
      const body = JSON.parse(call.mock.calls[0]![1].body);
      expect(body.input).toEqual([
        { role: 'user', content: JSON.stringify(source.fields) },
      ]);
      expect(body.instructions).toContain('ä, ö, ü and ß');
      expect(body.instructions).toContain('47');
      expect(JSON.stringify(body)).not.toContain('do not send');
      if (provider === 'api')
        expect(body.text.format.schema).toMatchObject({
          required: ['shortDescription'],
          additionalProperties: false,
        });
      else expect(body.text).toBeUndefined();
    }
  );
  it.each([
    'not JSON',
    '{}',
    JSON.stringify({ ...translated, alt: 'extra' }),
    JSON.stringify({ shortDescription: 'I dropped the token' }),
    JSON.stringify({ shortDescription: '{mascot}{mascot}' }),
    JSON.stringify({ shortDescription: '{mascot}' + 'a'.repeat(38) }),
  ])(
    'rejects invalid results and records measured usage for %s',
    async (raw) => {
      call.mockResolvedValue(stream(raw));
      const response = await translateCopy(
        { source: 'api', action: 'translate', model: 'small', content: source },
        'credential',
        new AbortController().signal
      );
      expect(response.result).toBeNull();
      expect(response.usage).toMatchObject({
        outcome: 'rejected',
        output: 500,
      });
      expect(call).toHaveBeenCalledTimes(1);
    }
  );
});
describe('single-purpose project text generation', () => {
  it.each(['api', 'chatgpt'] as const)(
    'sends one minimal request with explicit %s credentials',
    async (source) => {
      call.mockResolvedValue(stream(JSON.stringify({ variants: [rawPair] })));
      const request = {
        ...input,
        source,
        ...(source === 'chatgpt' ? { profileId: 'local-only' } : {}),
        privateDraft: 'keep private',
      };
      const { variants, usage: measurement } = await generateProjectTexts(
        request,
        'selected-credential',
        new AbortController().signal
      );
      expect(variants).toEqual([pair]);
      expect(measurement).toEqual({
        outcome: 'success',
        model: 'gpt-6-luna',
        source,
        effort: 'low',
        input: 1000,
        output: 500,
        cached: 0,
        write30m: 0,
        write12h: 0,
        reasoning: 120,
        nanoUsd: 350000,
      });
      expect(call).toHaveBeenCalledTimes(1);
      const [url, init] = call.mock.calls[0]!;
      expect(String(url)).toBe('https://api.openai.com/v1/responses');
      expect(init).toMatchObject({
        method: 'POST',
        redirect: 'error',
        cache: 'no-store',
      });
      const headers = new Headers(init.headers);
      expect(headers.get('Authorization')).toBe('Bearer selected-credential');
      expect(headers.has('OpenAI-Organization')).toBe(false);
      expect(headers.has('OpenAI-Project')).toBe(false);
      const body = JSON.parse(init.body);
      expect(body.instructions).toContain('ä, ö, ü and ß');
      expect(body.instructions).toContain('111');
      expect(body.instructions).toContain('47');
      expect(body.instructions).not.toContain('keep private');
      expect(body).toEqual({
        model: input.model,
        store: false,
        stream: true,
        instructions: expect.stringContaining('German and English'),
        reasoning: { effort: 'low' },
        input: [
          {
            role: 'user',
            content: JSON.stringify({ title: input.title, notes: input.notes }),
          },
        ],
        ...(source === 'api'
          ? {
              max_output_tokens: 1400,
              text: {
                format: {
                  name: 'project_descriptions',
                  type: 'json_schema',
                  strict: true,
                  schema: expect.objectContaining({
                    additionalProperties: false,
                  }),
                },
              },
            }
          : {}),
      });
    }
  );
  it('binds both language pairs to the length limits and accepts a final structured message without streaming deltas', async () => {
    const response = {
      type: 'response.completed',
      response: {
        model: 'gpt-6-luna',
        usage,
        output: [
          {
            type: 'message',
            content: [
              {
                type: 'output_text',
                text: JSON.stringify({ variants: [pair] }),
              },
            ],
          },
        ],
      },
    };
    call.mockResolvedValue(
      new Response(
        'event: response.completed\ndata: ' + JSON.stringify(response) + '\n\n',
        { headers: { 'Content-Type': 'text/event-stream' } }
      )
    );
    const result = await generateProjectTexts(
      input,
      'selected',
      new AbortController().signal
    );
    expect(result.variants).toEqual([pair]);
    const { schema } = JSON.parse(call.mock.calls[0]![1].body).text.format;
    const def = schema.properties.variants;
    expect(def).toMatchObject({ minItems: 1, maxItems: 2 });
    for (const language of ['de', 'en'])
      expect(def.items.properties[language]).toMatchObject({
        additionalProperties: false,
        properties: {
          featuredDescription: { maxLength: 111 },
          shortDescription: { maxLength: 47 },
        },
      });
  });
  it('only keeps fully valid pairs, including for English copy', async () => {
    call.mockResolvedValue(
      stream(
        JSON.stringify({
          variants: [rawPair, { ...rawPair, en: ['Valid', 'x'.repeat(48)] }],
        })
      )
    );
    expect(
      (
        await generateProjectTexts(
          { ...input, effort: undefined },
          'sample',
          new AbortController().signal
        )
      ).variants
    ).toEqual([pair]);
    expect(JSON.parse(call.mock.calls[0]![1].body)).not.toHaveProperty(
      'reasoning'
    );
  });
  it.each([
    ['invalid', 'bad JSON', 'response.completed'],
    [
      'missing translation',
      JSON.stringify({ variants: [{ de: rawPair.de }] }),
      'response.completed',
    ],
    [
      'short only',
      JSON.stringify({ variants: [{ de: rawPair.de, en: ['No short text'] }] }),
      'response.completed',
    ],
    ['partial', JSON.stringify({ variants: [rawPair] }), 'response.incomplete'],
    ['aborted', JSON.stringify({ variants: [rawPair] }), ''],
    [
      'placeholder',
      JSON.stringify({ variants: [{ ...rawPair, de: ['Titel', '{mascot}'] }] }),
      'response.completed',
    ],
    ['oversized', 'x'.repeat(6001), 'response.completed'],
    [
      'too long',
      JSON.stringify({
        variants: [{ ...rawPair, de: ['x'.repeat(112), 'Kurz'] }],
      }),
      'response.completed',
    ],
    [
      'surprise fields',
      JSON.stringify({ variants: [{ ...rawPair, more: 'x' }] }),
      'response.completed',
    ],
  ])('does not retry or use %s output', async (_, raw, end) => {
    call.mockResolvedValue(stream(raw, end));
    const result = await generateProjectTexts(
      input,
      'selected',
      new AbortController().signal
    );
    expect(result.variants).toEqual([]);
    expect(result.usage.outcome).toBe(
      end === 'response.completed' ? 'rejected' : 'incomplete'
    );
    expect(result.usage.nanoUsd).toBe(end ? 350000 : null);
    expect(call).toHaveBeenCalledTimes(1);
  });
  it('never retries a rate limit or substitutes an ambient key', async () => {
    call.mockResolvedValue(
      Response.json({ error: { message: 'limit' } }, { status: 429 })
    );
    await expect(
      generateProjectTexts(input, 'selected', new AbortController().signal)
    ).rejects.toMatchObject({ status: 429 });
    await expect(
      generateProjectTexts(input, '', new AbortController().signal)
    ).rejects.toThrow('Missing credential');
    expect(call).toHaveBeenCalledTimes(1);
  });
});
