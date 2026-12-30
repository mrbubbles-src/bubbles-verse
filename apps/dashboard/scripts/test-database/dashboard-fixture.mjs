import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { delimiter, dirname } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { serve, which } from 'bun';
import { SignJWT } from 'jose';

import { withTestDatabase } from './cluster.mjs';
import { knowledgeActors, withKnowledgeLogin } from './knowledge-accounts.mjs';
import { withLocalIssuer } from './knowledge-oauth-stack.mjs';
import { withLocalApp } from './local-app.mjs';
import { withLocalReader } from './reader.mjs';

const dashboard = new URL('../../', import.meta.url);
export const app = 'https://dashboard.example.test';

// Supabase SSR reads its synthetic session cookie, then verifies it over HTTP.
// Only return accounts corresponding to the exact two signed fixture tokens.
async function authCookie(clients, actor, login, email) {
  const user = {
    id: actor.id,
    email,
    email_confirmed_at: new Date().toISOString(),
    is_anonymous: false,
    app_metadata: { provider: 'github', providers: ['github'] },
    aud: 'authenticated',
    role: 'authenticated',
    identities: [
      {
        id: actor.provider,
        user_id: actor.id,
        identity_data: {
          user_name: login,
          sub: actor.provider,
          email_verified: true,
          email,
        },
        provider: 'github',
      },
    ],
  };
  const token = await new SignJWT({
    session_id: actor.session,
    role: 'authenticated',
    email,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .setSubject(actor.id)
    .setAudience('authenticated')
    .sign(randomBytes(32));
  clients.set('Bearer ' + token, user);
  const session = {
    access_token: token,
    refresh_token: randomUUID(),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user,
  };
  return (
    'sb-127-auth-token=base64-' +
    Buffer.from(JSON.stringify(session)).toString('base64url')
  );
}

async function startApps(env, clients, issuer, run) {
  await withTestDatabase(async (db, port) => {
    const { owner, member } = await knowledgeActors(db);
    const ownerCookie = await authCookie(
      clients,
      owner,
      'fixture',
      'owner@example.invalid'
    );
    const memberCookie = await authCookie(
      clients,
      member,
      'member',
      'member@example.invalid'
    );
    await db`insert into coding_vault_prod.knowledge_owner("authUserId","githubProviderId") values(${owner.id},${owner.provider})`;
    await db`insert into coding_vault_prod.vault_categories(id,name,slug) values('category','Backend','backend')`;
    await db`insert into coding_vault_prod.vault_categories(id,name,slug,"parentId") values('child','Performance','performance','category')`;
    await withKnowledgeLogin(db, port, 'prod', (_, sessionUrl) =>
      withKnowledgeLogin(
        db,
        port,
        'prod',
        (_, agentUrl) =>
          withLocalApp(
            dashboard,
            {
              ...env,
              VAULT_KNOWLEDGE_DATABASE_URL: sessionUrl,
              VAULT_AGENT_DATABASE_URL: agentUrl,
            },
            (origin) =>
              withLocalReader(db, port, (site) =>
                run({
                  origin,
                  site,
                  ownerCookie,
                  ownerId: owner.id,
                  issuer,
                  memberCookie,
                  memberId: member.id,
                })
              ),
            '/api/mcp',
            405
          ),
        true
      )
    );
  });
}

export async function withLocalDashboard(run) {
  const clients = new Map();
  let lookups = 0;
  const auth = serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch(req) {
      const user = clients.get(req.headers.get('authorization'));
      if (new URL(req.url).pathname === '/auth/v1/user' && user) {
        lookups++;
        return Response.json(user);
      }
      return Response.json(
        { message: 'Not an active fixture.' },
        { status: 401 }
      );
    },
  });
  try {
    // Next embeds NEXT_PUBLIC_* during compilation. Never reuse a build
    // configured with a real Supabase origin for synthetic authentication.
    const env = {
      NEXT_PUBLIC_APP_URL: app,
      NEXT_PUBLIC_AUTH_COOKIE_DOMAIN: new URL(app).hostname,
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:' + auth.port,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'local-synthetic-test',
      NEXT_TELEMETRY_DISABLED: '1',
      DATABASE_URL: '',
      VAULT_KNOWLEDGE_DATABASE_URL: '',
      VAULT_AGENT_DATABASE_URL: '',
      VAULT_MCP_OAUTH_ISSUER: '',
      VAULT_MCP_OAUTH_JWKS_URL: '',
      VAULT_MCP_OAUTH_CLIENT_ID: '',
      VAULT_MCP_OAUTH_BINDING_KEY: '',
    };
    const node = which('node');
    assert.ok(node, 'Node.js is required to build the Dashboard.');
    const path = [dirname(node), dirname(process.execPath), '/usr/bin', '/bin'];
    execFileSync(process.execPath, ['--no-env-file', 'run', 'build'], {
      cwd: fileURLToPath(dashboard),
      env: { PATH: path.join(delimiter), ...env },
      stdio: 'inherit',
    });
    await withLocalIssuer((issuer, settings) =>
      startApps({ ...env, ...settings }, clients, issuer, run)
    );
    assert.ok(lookups >= 2);
  } finally {
    await auth.stop(true);
  }
}
