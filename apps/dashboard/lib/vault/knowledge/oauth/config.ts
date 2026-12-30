import 'server-only';

import type { ApplicationStage } from '@bubbles/database-access/environment';

import { createHmac } from 'node:crypto';

import { applicationStage } from '@bubbles/database-access/environment';

import { loginUrl } from '../access/login';

export const scopes = [
  'vault:read',
  'vault:suggest',
  'vault:release_internal',
  'vault:public:read',
  'vault:public:suggest',
] as const;
export type VaultScope = (typeof scopes)[number];

const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);

function endpoint(value: string | undefined, stage: ApplicationStage) {
  if (!value || value.length > 1024) return null;
  const url = URL.parse(value);
  if (
    !url ||
    url.username ||
    url.password ||
    value.includes('?') ||
    value.includes('#') ||
    (value !== url.href && value !== url.origin)
  )
    return null;
  if (url.protocol === 'https:') return url;
  return stage === 'development' &&
    url.protocol === 'http:' &&
    loopback.has(url.hostname)
    ? url
    : null;
}

/** One client and issuer per environment. No endpoint comes from a token or a request header. */
export function oauthConfig(stage: ApplicationStage) {
  const app = endpoint(process.env.NEXT_PUBLIC_APP_URL, stage);
  const issuer = process.env.VAULT_MCP_OAUTH_ISSUER;
  const authority = endpoint(issuer, stage);
  const keys = endpoint(process.env.VAULT_MCP_OAUTH_JWKS_URL, stage);
  const clientId = process.env.VAULT_MCP_OAUTH_CLIENT_ID;
  const bindingKey = process.env.VAULT_MCP_OAUTH_BINDING_KEY;
  if (
    applicationStage(process.env) !== stage ||
    !loginUrl('agent') ||
    !app ||
    app.pathname !== '/' ||
    !issuer ||
    !authority ||
    !keys ||
    authority.origin !== keys.origin ||
    !clientId ||
    !/^[\x21-\x7e]{1,256}$/.test(clientId) ||
    !bindingKey ||
    !/^[a-f0-9]{64}$/.test(bindingKey)
  )
    return null;

  const resource = app.origin + '/api/mcp';
  return {
    resource,
    metadataUrl: app.origin + '/.well-known/oauth-protected-resource/api/mcp',
    issuer,
    keys,
    clientId,
    // Database authentication requires a proof independent of the public
    // connection ID. Keep the key and the signed token in the server process.
    proof(subject: string, id: string) {
      return createHmac('sha256', Buffer.from(bindingKey, 'hex'))
        .update(
          JSON.stringify([
            'vault-oauth-v1',
            stage,
            resource,
            issuer,
            clientId,
            subject,
            id,
          ])
        )
        .digest('hex');
    },
  };
}

export type OAuthConfig = NonNullable<ReturnType<typeof oauthConfig>>;
