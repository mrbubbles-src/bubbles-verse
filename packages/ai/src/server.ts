import 'server-only';

import OpenAI from 'openai';

import type { UsageContext, UsageMeasurement } from './usage';
import { measureUsage } from './usage';

type TextTask<T> = {
  credential: string;
  signal: AbortSignal;
  instructions: string;
  input: string;
  apiFormat?: { name: string; schema: Record<string, unknown> };
  parse: (raw: string) => T | null;
};

/** One server-side text operation. The caller authorizes the user and supplies
 * one credential, the feature's instructions and its result validator.
 * There is no ambient API key, automatic retry or alternate billing source. */
export async function runTextTask<T>(
  request: UsageContext,
  { credential, signal, instructions, input, apiFormat, parse }: TextTask<T>
): Promise<{ result: T | null; usage: UsageMeasurement }> {
  if (!credential.trim()) throw new Error('Missing credential');
  const client = new OpenAI({
    apiKey: credential,
    baseURL: 'https://api.openai.com/v1',
    organization: null,
    project: null,
    maxRetries: 0,
    timeout: 40000,
    logLevel: 'off',
    fetchOptions: { cache: 'no-store', redirect: 'error' },
  });

  const stream = await client.responses.create(
    {
      model: request.model,
      ...(request.effort ? { reasoning: { effort: request.effort } } : {}),
      instructions,
      input: [{ role: 'user', content: input }],
      stream: true,
      store: false,
      ...(request.source === 'api'
        ? {
            max_output_tokens: 1400,
            ...(apiFormat
              ? {
                  text: {
                    format: {
                      ...apiFormat,
                      type: 'json_schema' as const,
                      strict: true,
                    },
                  },
                }
              : {}),
          }
        : {}),
    },
    { signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]) }
  );

  let raw = '';
  let tooLong = false;
  for await (const event of stream) {
    if (event.type === 'response.output_text.delta' && !tooLong) {
      if (raw.length + event.delta.length > 6000) tooLong = true;
      else raw += event.delta;
    }
    // Drain even an oversized reply to the terminal event. Rejected copy
    // and interrupted generations may have consumed tokens too.
    if (event.type === 'response.completed') {
      // Some transports only include the final text in the completed message.
      if (!raw && !tooLong) {
        for (const item of event.response.output ?? []) {
          if (item.type !== 'message') continue;
          for (const part of item.content)
            if (part.type === 'output_text') raw += part.text;
        }
      }
      const result = tooLong || raw.length > 6000 ? null : parse(raw);
      return {
        result,
        usage: measureUsage(
          request,
          result !== null ? 'success' : 'rejected',
          event.response
        ),
      };
    }
    if (
      event.type === 'response.failed' ||
      event.type === 'response.incomplete'
    ) {
      return {
        result: null,
        usage: measureUsage(
          request,
          event.type === 'response.failed' ? 'failed' : 'incomplete',
          event.response
        ),
      };
    }
    if (event.type === 'error')
      return { result: null, usage: measureUsage(request, 'failed') };
  }
  return { result: null, usage: measureUsage(request, 'incomplete') };
}
