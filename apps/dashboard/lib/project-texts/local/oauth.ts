import 'server-only';

import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';

import type { LocalAccount, LocalSession } from './store';

const issuer = 'https://auth.openai.com';
const resource = 'https://api.openai.com/v1';
const initialId = 'dynamic_agent_client';
const jwks = createRemoteJWKSet(new URL('/.well-known/jwks.json', issuer), {
  timeoutDuration: 6000,
});
const planScope = 'chatgpt.tokens.use.direct';

const tokens = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  id_token: z.string().min(1).optional(),
  token_type: z.string().regex(/^bearer$/i),
  expires_in: z.number().int().positive(),
  scope: z.string().optional(),
});

const secret = () => randomBytes(32).toString('base64url');

export function createLogin(
  account: { hostId: string; clientId?: string },
  redirectUri: string
) {
  const verifier = secret();
  const state = secret();
  const nonce = secret();
  const clientId = account.clientId;
  const url = new URL('/api/accounts/authorize', issuer);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId ?? initialId,
    ...(!clientId && { agent_name_hint: 'Bubbles-Verse Dashboard' }),
    ext_agent_host_id: account.hostId,
    redirect_uri: redirectUri,
    scope: 'openid profile email offline_access resource.invoke ' + planScope,
    resource,
    state,
    nonce,
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  }).toString();
  return { url: url.href, state, nonce, verifier, clientId, redirectUri };
}

async function post(
  operation: 'token' | 'revoke',
  values: Record<string, string>
) {
  return fetch(issuer + '/api/accounts/oauth/' + operation, {
    method: 'POST',
    body: new URLSearchParams(values),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
}

function hasPermission(scopes: string[]) {
  return scopes.includes(planScope) && scopes.includes('resource.invoke');
}

function parseSession(
  result: z.infer<typeof tokens>,
  profileId: string,
  previous?: LocalSession
): LocalSession {
  const scopes = result.scope?.split(/\s+/) ?? previous?.scopes;
  const refreshToken = result.refresh_token ?? previous?.refreshToken;
  if (!scopes || !hasPermission(scopes) || !refreshToken) {
    throw new Error('ChatGPT plan not authorized');
  }
  return {
    profileId,
    accessToken: result.access_token,
    refreshToken,
    scopes,
    expiresAt: Date.now() + result.expires_in * 1000,
  };
}

async function verifyIdentity(token: string, clientId: string, nonce?: string) {
  const { payload, protectedHeader } = await jwtVerify(token, jwks, {
    issuer,
    audience: clientId,
    algorithms: ['RS256'],
    requiredClaims: ['sub', 'iat', 'exp'],
    clockTolerance: 5,
  });
  if (
    !protectedHeader.kid ||
    !payload.sub ||
    (nonce && payload.nonce !== nonce) ||
    (payload.azp !== undefined && payload.azp !== clientId) ||
    (Array.isArray(payload.aud) &&
      payload.aud.length > 1 &&
      payload.azp !== clientId) ||
    Number(payload.iat) > Math.floor(Date.now() / 1000) + 5
  ) {
    throw new Error('Invalid ChatGPT identity');
  }
  return {
    subject: payload.sub,
    email:
      typeof payload.email === 'string' && payload.email_verified === true
        ? payload.email
        : undefined,
  };
}

/** Never persist an authorization code, an unverified identity or a client without plan access. */
export async function finishLogin(
  account: LocalAccount,
  login: ReturnType<typeof createLogin>,
  query: URLSearchParams
) {
  const issued = query.get('client_id') ?? login.clientId;
  const code = query.get('code');
  const saved = account.profiles.find((item) => item.clientId === issued);
  if (
    query.get('state') !== login.state ||
    query.has('error') ||
    !code ||
    ['client_id', 'code', 'state', 'iss'].some(
      (k) => query.getAll(k).length > 1
    ) ||
    (query.has('iss') && query.get('iss') !== issuer) ||
    !issued ||
    issued === initialId ||
    (login.clientId && login.clientId !== issued) ||
    saved?.clientId !== login.clientId ||
    account.session
  )
    throw new Error('Invalid ChatGPT authorization');
  const response = await post('token', {
    grant_type: 'authorization_code',
    code,
    code_verifier: login.verifier,
    redirect_uri: login.redirectUri,
    client_id: issued,
    resource,
  });
  if (!response.ok) throw new Error('ChatGPT authorization expired');
  const result = tokens.parse(await response.json());
  if (!result.id_token) throw new Error('Missing ChatGPT identity');
  const { subject, email } = await verifyIdentity(
    result.id_token,
    issued,
    login.nonce
  );
  if (saved && saved.subject !== subject)
    throw new Error('Different ChatGPT account');
  const profileId = saved?.id ?? randomUUID();
  account.session = parseSession(result, profileId);
  if (!saved)
    account.profiles.push({
      id: profileId,
      clientId: issued,
      subject,
      welcomed: false,
      label:
        'Konto ' + (account.profiles.length + 1) + (email ? ' · ' + email : ''),
    });
}

/** The caller serializes each read/refresh/write for this registration. */
export async function currentToken(account: LocalAccount) {
  const session = account.session;
  if (!session) return null;
  const registration = account.profiles.find(
    (item) => item.id === session.profileId
  );
  if (!registration || !hasPermission(session.scopes)) {
    delete account.session;
    return null;
  }
  if (session.expiresAt > Date.now() + 60000) return session.accessToken;
  const response = await post('token', {
    grant_type: 'refresh_token',
    client_id: registration.clientId,
    refresh_token: session.refreshToken,
    resource,
  });
  if (response.status === 400 || response.status === 401) {
    delete account.session;
    return null;
  }
  if (!response.ok) throw new Error('ChatGPT unavailable');
  const result = tokens.parse(await response.json());
  if (
    result.id_token &&
    (await verifyIdentity(result.id_token, registration.clientId)).subject !==
      registration.subject
  ) {
    delete account.session;
    return null;
  }
  if (result.scope !== undefined && !hasPermission(result.scope.split(/\s+/))) {
    delete account.session;
    return null;
  }
  account.session = parseSession(result, registration.id, session);
  return account.session.accessToken;
}

export async function signOut(account: LocalAccount, profileId?: string) {
  const session = account.session;
  if (!session) return true;
  const registration = account.profiles.find(
    (item) => item.id === session.profileId
  );
  if (!registration || profileId !== registration.id)
    throw new Error('Profile changed');
  const params = {
    token: session.refreshToken,
    token_type_hint: 'refresh_token',
    client_id: registration.clientId,
  };
  delete account.session;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await delay(400);
    const response = await post('revoke', params).catch(() => null);
    if (response?.status === 200) return true;
    if (response && response.status < 500) break;
  }
  return false;
}
