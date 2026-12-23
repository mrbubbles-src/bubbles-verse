import type { ProjectTextReply } from '@/lib/project-texts/contract';
import type { UsageMeasurement } from '@bubbles/ai/usage';

import { saveProjectUsage } from '@/lib/ai-usage/store';
import { checkDashboardAccess } from '@/lib/auth/session';
import {
  apiCredential,
  apiModels,
  dashboardOrigin,
  ownerUsageRuntime,
  projectTextSources,
} from '@/lib/project-texts/access';
import { projectInputLimits } from '@/lib/project-texts/contract';
import { generateProjectTexts } from '@/lib/project-texts/generate';
import { translateCopy } from '@/lib/project-texts/translate';
import {
  translationFeature,
  translationInput,
} from '@/lib/project-texts/translation';

import {
  acceptsSelection,
  effortLevels,
  modelOption,
} from '@bubbles/ai/models';
import { measureUsage } from '@bubbles/ai/usage';
import { z } from 'zod';

const suggestion = {
  action: z.literal('suggest'),
  effort: z.enum(effortLevels).optional(),
  title: z.string().trim().min(1).max(projectInputLimits.title),
  notes: z.string().trim().min(1).max(projectInputLimits.notes),
  model: z.string().min(1).max(128),
};
const translation = {
  action: z.literal('translate'),
  model: suggestion.model,
  effort: suggestion.effort,
  content: translationInput,
};
const requestSchema = z.union([
  z.strictObject({ ...translation, source: z.literal('api') }),
  z.strictObject({
    ...translation,
    source: z.literal('chatgpt'),
    profileId: z.uuid(),
  }),
  z.strictObject({
    action: z.literal('status'),
    source: z.enum(['api', 'chatgpt']),
  }),
  z.strictObject({
    source: z.literal('chatgpt'),
    action: z.enum(['connect', 'disconnect']),
    profileId: z.uuid().optional(),
  }),
  z.strictObject({ ...suggestion, source: z.literal('api') }),
  z.strictObject({
    ...suggestion,
    source: z.literal('chatgpt'),
    profileId: z.uuid(),
  }),
]);

function reply(body: ProjectTextReply, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

function failure(
  error: Extract<ProjectTextReply, { kind: 'error' }>['error'],
  status: number
) {
  return reply({ kind: 'error', error }, status);
}

/** Only an explicit same-origin owner request can start login, inspect models or spend tokens. */
export async function POST(request: Request) {
  const origin = dashboardOrigin(request.headers);
  if (
    !origin ||
    request.headers.get('origin') !== origin ||
    request.headers.get('content-type')?.split(';')[0]?.trim() !==
      'application/json'
  )
    return failure('access', 403);
  if (Number(request.headers.get('content-length')) > 12000)
    return failure('input', 413);

  let lastUsage: Awaited<ReturnType<typeof saveProjectUsage>> | undefined;
  try {
    const access = await checkDashboardAccess();
    if (access.status !== 200) return failure('access', access.status);
    const runtime = ownerUsageRuntime(access.session, request.headers);
    const sources = projectTextSources(runtime);
    if (!runtime || !sources.length) return failure('access', 403);
    const parsed = requestSchema.safeParse(
      await request.json().catch(() => null)
    );
    if (!parsed.success) return failure('input', 400);

    const data = parsed.data;
    // A stale local tab must never turn a ChatGPT request into a billable API call.
    const { source } = data;
    if (!sources.includes(source)) return failure('access', 403);
    let credential: string;
    if (process.env.NODE_ENV === 'development' && source === 'chatgpt') {
      const local = await import('@/lib/project-texts/local/connection');
      const userId = access.session.user.id;
      if (data.source !== 'chatgpt') return failure('access', 403);
      if (data.action === 'connect')
        return reply({
          kind: 'authorization',
          url: await local.beginConnection(userId, data.profileId),
        });
      if (data.action === 'disconnect')
        return reply(await local.disconnect(userId, data.profileId));
      if (data.action !== 'suggest' && data.action !== 'translate')
        return reply(await local.connectionStatus(userId));

      const connection = await local.getLocalModels(userId, data.profileId);
      if (!connection) return failure('connection', 409);
      if (!acceptsSelection(connection.models, data.model, data.effort))
        return failure('model', 400);
      credential = connection.accessToken;
    } else if (source === 'api') {
      const models = apiModels(runtime).map((id) => modelOption(id, id));
      const key = await apiCredential(runtime);
      if (!key) return failure('connection', 409);
      if (data.action === 'status')
        return reply({
          kind: 'ready',
          models,
        });
      if (data.action !== 'suggest' && data.action !== 'translate')
        return failure('access', 403);
      if (!acceptsSelection(models, data.model, data.effort))
        return failure('model', 400);
      credential = key;
    } else {
      return failure('access', 403);
    }
    const record = (usage: UsageMeasurement) =>
      data.action === 'translate'
        ? saveProjectUsage(
            access.session,
            request.headers,
            usage,
            translationFeature[data.content.topic]
          )
        : saveProjectUsage(access.session, request.headers, usage);
    const failed = async (error: unknown): Promise<never> => {
      lastUsage = await record(measureUsage(data, 'failed'));
      throw error;
    };
    if (data.action === 'translate') {
      const { result, usage } = await translateCopy(
        data,
        credential,
        request.signal
      ).catch(failed);
      const receipt = await record(usage);
      return result
        ? reply({ kind: 'translation', fields: result, usage: receipt })
        : reply({ kind: 'error', error: 'result', usage: receipt }, 422);
    }
    const { variants, usage } = await generateProjectTexts(
      data,
      credential,
      request.signal
    ).catch(failed);
    const receipt = await record(usage);
    return variants.length
      ? reply({ kind: 'suggestions', variants, usage: receipt })
      : reply({ kind: 'error', error: 'result', usage: receipt }, 422);
  } catch (error) {
    const unavailable = (
      reason: Extract<ProjectTextReply, { kind: 'error' }>['error'],
      status: number
    ) => reply({ kind: 'error', error: reason, usage: lastUsage }, status);
    if (error && typeof error === 'object' && 'status' in error) {
      if (error.status === 429) return unavailable('limit', 429);
      if (error.status === 401 || error.status === 403)
        return unavailable('connection', 409);
    }
    // Never log provider errors, prompts, credentials or sensitive query parameters.
    return unavailable('request', 502);
  }
}
