import process from 'node:process';

import { clearCachedBubblesPostgresClientsForTests } from '@bubbles/database-access/postgres';
import { serve } from 'bun';

import { GET as metadata } from '../../app/.well-known/oauth-protected-resource/api/mcp/route';
import { POST as mcp } from '../../app/api/mcp/route';
import { POST as article } from '../../app/api/v1/vault/articles/read/route';
import { POST as section } from '../../app/api/v1/vault/articles/section/route';
import { POST as search } from '../../app/api/v1/vault/search/route';
import { POST as create } from '../../app/api/v1/vault/submissions/route';
import { POST as update } from '../../app/api/v1/vault/submissions/updates/route';
import { knowledgeClient } from '../../lib/vault/knowledge/database';

const routes = new Map([
  ['/.well-known/oauth-protected-resource/api/mcp', metadata],
  ['/api/mcp', mcp],
  ['/api/v1/vault/search', search],
  ['/api/v1/vault/articles/read', article],
  ['/api/v1/vault/articles/section', section],
  ['/api/v1/vault/submissions', create],
  ['/api/v1/vault/submissions/updates', update],
]);

/** Serve the actual handlers on one loopback port using only the ephemeral database. */
export async function withLocalAgent(
  { owner, agentUrl },
  run,
  { tls, onMessage, ...oauth } = {}
) {
  const server = serve({
    tls,
    hostname: '127.0.0.1',
    port: 0,
    development: false,
    async fetch(request) {
      const route = routes.get(new URL(request.url).pathname);
      if (route === mcp && request.method !== 'POST')
        return new Response(null, { status: 405 });
      if (route === mcp && onMessage) onMessage(await request.clone().json());
      return route ? route(request) : new Response(null, { status: 404 });
    },
  });
  const origin = server.url.origin;
  const { stage } = owner;
  const production = stage === 'production';
  const values = {
    NODE_ENV: stage,
    VERCEL: production ? '1' : '',
    VERCEL_ENV: production ? 'production' : '',
    VERCEL_TARGET_ENV: '',
    VERCEL_URL: '',
    NEXT_PUBLIC_APP_URL: production
      ? origin.replace('http:', 'https:')
      : origin,
    VAULT_AGENT_DATABASE_URL: agentUrl,
    VAULT_MCP_OAUTH_ISSUER: oauth.issuer ?? '',
    VAULT_MCP_OAUTH_JWKS_URL: oauth.keys ?? '',
    VAULT_MCP_OAUTH_CLIENT_ID: oauth.client ?? '',
    VAULT_MCP_OAUTH_BINDING_KEY: oauth.binding ?? '',
  };
  const old = Object.fromEntries(
    Object.keys(values).map((key) => [key, process.env[key]])
  );
  Object.assign(process.env, values);
  try {
    await run(origin);
  } finally {
    await server.stop(true);
    await knowledgeClient(stage, 'agent').end();
    clearCachedBubblesPostgresClientsForTests();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}
