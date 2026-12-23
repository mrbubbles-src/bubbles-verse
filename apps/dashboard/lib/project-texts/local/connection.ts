import 'server-only';

import { createServer } from 'node:http';

import { modelOption } from '@bubbles/ai/models';
import { z } from 'zod';

import type { ProjectModel } from '../contract';
import type { LocalAccount } from './store';
import { createLogin, currentToken, finishLogin, signOut } from './oauth';
import { withLocalAccount } from './store';

type Attempt = { close: () => void };
const runtime = globalThis as typeof globalThis & {
  bubblesDashboardLogins?: Map<string, Attempt>;
};
const pending = (runtime.bubblesDashboardLogins ??= new Map<string, Attempt>());

/** One short-lived, loopback-only callback per dashboard owner. No OAuth code goes through Next logs. */
export async function beginConnection(userId: string, profileId?: string) {
  const account = await withLocalAccount(
    userId,
    ({ hostId, profiles, session }) => {
      const saved = profiles.find((item) => item.id === profileId);
      if (session || (profileId && !saved)) throw new Error('Profile changed');
      return { hostId, clientId: saved?.clientId };
    }
  );
  pending.get(userId)?.close();
  const server = createServer({ requestTimeout: 15000, headersTimeout: 12000 });
  const address = await new Promise<string>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const bound = server.address();
      if (!bound || typeof bound === 'string') {
        server.close();
        reject(new Error('Local callback unavailable'));
        return;
      }
      resolve('127.0.0.1:' + bound.port);
    });
  });
  const origin = 'http://' + address;
  const login = createLogin(account, origin + '/auth/callback');
  let consumed = false;
  const attempt = {
    close() {
      clearTimeout(timeout);
      if (pending.get(userId) === attempt) pending.delete(userId);
      server.close();
    },
  };
  const timeout = setTimeout(() => attempt.close(), 10 * 60 * 1000);
  timeout.unref();
  server.unref();
  server.on('error', () => attempt.close());
  pending.set(userId, attempt);
  server.on('request', async (request, response) => {
    response.setHeader('content-type', 'text/plain; charset=utf-8');
    response.setHeader(
      'content-security-policy',
      "default-src 'none'; frame-ancestors 'none'"
    );
    response.setHeader('referrer-policy', 'no-referrer');
    response.setHeader('cache-control', 'no-store');
    response.setHeader('x-content-type-options', 'nosniff');
    response.setHeader('connection', 'close');
    const url = URL.parse(request.url ?? '', origin);
    if (
      consumed ||
      pending.get(userId) !== attempt ||
      request.method !== 'GET' ||
      request.headers.host !== address ||
      url?.origin !== origin ||
      url.pathname !== '/auth/callback' ||
      url.searchParams.get('state') !== login.state
    ) {
      response.writeHead(400).end('Ungültiger Aufruf.');
      return;
    }
    consumed = true;
    try {
      await withLocalAccount(userId, async (local) => {
        await finishLogin(local, login, url.searchParams);
        if (pending.get(userId) !== attempt) throw new Error('Cancelled');
      });
      response.end(
        'ChatGPT ist lokal verbunden. Du kannst diesen Tab schließen und im Dashboard die Verbindung prüfen.'
      );
    } catch {
      response
        .writeHead(400)
        .end(
          'Die Verbindung wurde nicht hergestellt. Schließe diesen Tab und versuche es im Dashboard erneut.'
        );
    } finally {
      attempt.close();
    }
  });
  return login.url;
}

function savedProfiles(account: LocalAccount) {
  return account.profiles.map(({ id, label }) => ({ id, label }));
}

export async function disconnect(userId: string, profileId?: string) {
  pending.get(userId)?.close();
  return withLocalAccount(userId, async (account) => ({
    kind: 'disconnected' as const,
    revocationPending: !(await signOut(account, profileId)),
    profiles: savedProfiles(account),
  }));
}

const catalog = z.object({
  models: z.array(
    z.object({
      slug: z.string().min(1),
      display_name: z.string().min(1),
      visibility: z.string(),
      supported_reasoning_levels: z.unknown().optional(),
    })
  ),
});

/** The OAuth model catalog has a different shape than the API-key model catalog. */
export async function getLocalModels(userId: string, profileId?: string) {
  const accessToken = await withLocalAccount(userId, (account) => {
    if (profileId && profileId !== account.session?.profileId) return null;
    return currentToken(account);
  });
  if (!accessToken) return null;
  const response = await fetch('https://api.openai.com/v1/models', {
    headers: { Authorization: 'Bearer ' + accessToken },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 401 || response.status === 403) {
    await withLocalAccount(userId, (account) => {
      if (account.session?.accessToken === accessToken) delete account.session;
    });
    return null;
  }
  if (!response.ok) throw new Error('Model catalog unavailable');
  const data = catalog.parse(await response.json());
  const models: ProjectModel[] = data.models
    .filter((m) => m.visibility === 'list')
    .map((m) =>
      modelOption(m.slug, m.display_name, m.supported_reasoning_levels)
    );
  // Signing out while the catalog was loading must also cancel this request.
  return withLocalAccount(userId, (account) => {
    if (accessToken !== account.session?.accessToken) return null;
    const profile = account.profiles.find(
      (item) => item.id === account.session?.profileId
    );
    if (!profile || (profileId && profile.id !== profileId)) return null;
    const welcome = !profile.welcomed;
    if (!profileId) profile.welcomed = true;
    return {
      accessToken,
      models,
      welcome,
      profile: { id: profile.id, label: profile.label },
    };
  });
}

export async function connectionStatus(userId: string) {
  const data = await getLocalModels(userId).catch(() => null);
  if (data)
    return {
      kind: 'ready',
      models: data.models,
      welcome: data.welcome,
      profile: data.profile,
    } as const;

  // Local sign-out must still work when refresh or the model catalog is offline.
  return withLocalAccount(userId, (account) => {
    const profiles = savedProfiles(account);
    const profile = profiles.find(
      (item) => item.id === account.session?.profileId
    );
    if (profile)
      return {
        kind: 'ready' as const,
        models: [],
        profile,
        catalogUnavailable: true,
      };
    return {
      kind: 'disconnected',
      profiles,
      ...(pending.has(userId) && { pending: true }),
    } as const;
  });
}
