// @vitest-environment node

import { generateProjectTexts } from '@/lib/project-texts/generate';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const input = {
  source: 'api',
  action: 'suggest',
  language: 'de',
  notes: 'Kurze Spaziergänge zählen auch.',
  model: 'small',
  title: 'It Counts',
} as const;
const pair = {
  featuredDescription: 'Ich zähle auch den Spaziergang zum Bäcker.',
  shortDescription: 'Auch kleine Schritte zählen.',
};
const call = vi.fn();

function stream(raw: string, end = 'response.completed') {
  const event = (type: string, extra: Record<string, unknown>) =>
    'event: ' + type + '\ndata: ' + JSON.stringify({ type, ...extra }) + '\n\n';
  const data =
    event('response.output_text.delta', { delta: raw.slice(0, 10) }) +
    event('response.output_text.delta', { delta: raw.slice(10) }) +
    (end ? event(end, { response: {} }) : '');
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

describe('single-purpose project text generation', () => {
  it.each(['api', 'chatgpt'] as const)(
    'sends one minimal request with explicit %s credentials',
    async (source) => {
      call.mockResolvedValue(stream(JSON.stringify({ variants: [pair] })));
      const request = {
        ...input,
        source,
        ...(source === 'chatgpt' ? { profileId: 'local-only' } : {}),
        privateDraft: 'keep private',
      };
      const variants = await generateProjectTexts(
        request,
        'selected-credential',
        new AbortController().signal
      );
      expect(variants).toEqual([pair]);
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
      expect(body).toEqual({
        model: input.model,
        store: false,
        stream: true,
        instructions: expect.stringContaining('Deutsch'),
        input: [
          {
            role: 'user',
            content: JSON.stringify({ title: input.title, notes: input.notes }),
          },
        ],
        ...(source === 'api' ? { max_output_tokens: 1400 } : {}),
      });
    }
  );
  it('only keeps fully valid pairs, including for English copy', async () => {
    call.mockResolvedValue(
      stream(
        JSON.stringify({
          variants: [pair, { ...pair, shortDescription: 'x'.repeat(48) }],
        })
      )
    );
    expect(
      await generateProjectTexts(
        { ...input, language: 'en' },
        'sample',
        new AbortController().signal
      )
    ).toEqual([pair]);
    expect(JSON.parse(call.mock.calls[0]![1].body).instructions).toContain(
      'Englisch'
    );
  });
  it.each([
    ['invalid', 'bad JSON', 'response.completed'],
    ['partial', JSON.stringify({ variants: [pair] }), 'response.incomplete'],
    ['aborted', JSON.stringify({ variants: [pair] }), ''],
    [
      'placeholder',
      JSON.stringify({ variants: [{ ...pair, shortDescription: '{mascot}' }] }),
      'response.completed',
    ],
    ['oversized', 'x'.repeat(6001), 'response.completed'],
    [
      'too long',
      JSON.stringify({
        variants: [{ ...pair, featuredDescription: 'x'.repeat(112) }],
      }),
      'response.completed',
    ],
    [
      'surprise fields',
      JSON.stringify({ variants: [{ ...pair, more: 'x' }] }),
      'response.completed',
    ],
  ])('does not retry or use %s output', async (_, raw, end) => {
    call.mockResolvedValue(stream(raw, end));
    expect(
      await generateProjectTexts(
        input,
        'selected',
        new AbortController().signal
      )
    ).toEqual([]);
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
