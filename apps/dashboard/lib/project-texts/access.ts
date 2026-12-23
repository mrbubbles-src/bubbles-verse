import 'server-only';

import type { DashboardSession } from '@/lib/auth/session';

import {
  getGithubIdentityUsername,
  isAllowedGithubIdentity,
  parseGithubOwnerAllowlist,
} from '@/lib/auth/allowed-identities';

import { z } from 'zod';

import type { ProjectTextSource } from './contract';

const developmentOrigins = new Set([
  'http://dashboard.mrbubbles.test:3004',
  'http://127.0.0.1:3004',
  'http://localhost:3004',
]);

/** Use the exact configured dashboard origin for both the page and its JSON endpoint. */
export function dashboardOrigin(headers: Pick<Headers, 'get'>) {
  const app = URL.parse(process.env.NEXT_PUBLIC_APP_URL ?? '');
  if (!app || app.host !== headers.get('host')) return null;
  const forwardedHost = headers.get('x-forwarded-host');
  if (forwardedHost && forwardedHost !== app.host) return null;
  return app.origin;
}

type Runtime = 'local' | 'production';

export function apiModels(runtime: Runtime) {
  const configured =
    runtime === 'local'
      ? process.env.DASHBOARD_LOCAL_OPENAI_MODELS
      : process.env.DASHBOARD_OPENAI_MODELS;
  const models = (configured ?? '').split(',').map((model) => model.trim());
  return [
    ...new Set(
      models.filter((model) => /^[a-z0-9][a-z0-9._-]{0,99}$/.test(model))
    ),
  ];
}

/** Authorization is independent of model availability, so history remains readable without a key. */
export function ownerUsageRuntime(
  session: DashboardSession,
  headers: Pick<Headers, 'get'>
): Runtime | null {
  const { accessEntry, user } = session;
  const origin = dashboardOrigin(headers);
  if (
    !origin ||
    !accessEntry.dashboardAccess ||
    accessEntry.userRole !== 'owner' ||
    !z.uuid().safeParse(user.id).success
  )
    return null;
  const ownerId = process.env.DASHBOARD_AI_OWNER_ID?.trim();

  if (process.env.NODE_ENV === 'development') {
    if (
      process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.VERCEL_URL ||
      process.env.VERCEL_TARGET_ENV ||
      !developmentOrigins.has(origin)
    )
      return null;
    const peer = headers.get('x-forwarded-for');
    if (peer && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(peer))
      return null;

    // Existing local installs have a single trusted GitHub owner. Never trust editable metadata.
    if (ownerId) return user.id === ownerId ? 'local' : null;
    const allowed = parseGithubOwnerAllowlist(
      process.env.GITHUB_OWNER_ALLOWLIST ?? ''
    );
    const github = getGithubIdentityUsername(user);
    return allowed.length === 1 && isAllowedGithubIdentity(github, allowed)
      ? 'local'
      : null;
  }

  if (
    process.env.NODE_ENV !== 'production' ||
    process.env.VERCEL_ENV !== 'production' ||
    (process.env.VERCEL_TARGET_ENV &&
      process.env.VERCEL_TARGET_ENV !== 'production') ||
    !origin.startsWith('https://') ||
    !ownerId ||
    ownerId !== user.id
  )
    return null;
  return 'production';
}

/** First entry is the UI default. Every request must still name one allowed source explicitly. */
export function projectTextSources(
  runtime: Runtime | null
): ProjectTextSource[] {
  if (!runtime) return [];
  const models = apiModels(runtime);
  if (runtime === 'local')
    return models.length ? ['api', 'chatgpt'] : ['chatgpt'];
  return models.length && process.env.DASHBOARD_OPENAI_API_KEY?.trim()
    ? ['api']
    : [];
}

export async function apiCredential(
  runtime: Runtime
): Promise<string | undefined> {
  if (process.env.NODE_ENV === 'development' && runtime === 'local') {
    const { readLocalApiKey } = await import('./local/api-key');
    return readLocalApiKey();
  }
  if (process.env.NODE_ENV === 'production' && runtime === 'production')
    return process.env.DASHBOARD_OPENAI_API_KEY?.trim();
}
