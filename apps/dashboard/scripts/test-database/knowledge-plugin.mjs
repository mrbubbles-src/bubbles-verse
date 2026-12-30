import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  appServer,
  executable,
  start,
  toolCalls,
} from '../test-helpers/local-codex.mjs';
import { loopbackTls } from '../test-helpers/local-tls.mjs';
import { turnFixture } from '../test-helpers/local-turn.mjs';
import {
  marketplaceName,
  pluginFixture,
} from '../test-helpers/plugin-marketplace.mjs';
import { connection } from './knowledge-credentials.mjs';
import { withLocalAgent } from './knowledge-http.mjs';
import { withFixtureIssuer } from './knowledge-issuer.mjs';
import { authorizationFixture } from './knowledge-pkce.mjs';
import { example } from './knowledge-submissions.mjs';

const server = 'coding_vault';
// Codex uses this public client ID when the authorization server supports CIMD.
// The fixture matches the identifier locally and never fetches the document.
const clientId = 'https://chatgpt.com/oauth/codex/client.json';

async function login(rpc, client, settings, fixture, grant, allow) {
  const { authorizationUrl, loginId } = await rpc('mcpServer/oauth/login', {
    name: server,
    // The declined first request uses only the discovered default scope.
    ...(allow && { scopes: grant.scopes }),
    timeoutSecs: 15,
  });
  const url = fixture.consent(authorizationUrl, settings, grant, allow);
  const response = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(10000),
  });
  await response.body?.cancel();
  if (allow) assert.ok(response.status >= 200 && response.status < 400);
  for (;;) {
    const message = JSON.parse(await client.line());
    assert.equal(message.id, undefined, 'Unexpected client request');
    if (message.method !== 'mcpServer/oauthLogin/completed') continue;
    assert.equal(message.params.name, server);
    assert.equal(message.params.loginId, loginId);
    assert.equal(message.params.success, allow);
    assert.equal(fixture.exchanged(), allow);
    return;
  }
}

async function exercise(
  context,
  origin,
  settings,
  fixture,
  { home, certFile, writes }
) {
  const { member, spaceId } = context;
  const resource = origin + '/api/mcp';
  const selection = await pluginFixture(home, { format: 'portable', resource });
  const pluginId = selection.pluginName + '@' + marketplaceName;
  const { credentialId } = await connection(member, {
    action: 'issue',
    label: 'Disposable plugin',
    audience: 'mcp_oauth',
    assignments: [{ spaceId, actions: ['read', 'suggest'] }],
  });
  let client, scripted;
  try {
    scripted = turnFixture(credentialId);
    // The local overlay sets only the approval policy. The MCP connection and skill come from the ZIP.
    await writeFile(
      join(home, 'config.toml'),
      [
        'mcp_oauth_credentials_store = "file"',
        ...scripted.config,
        '[features]',
        'plugins = true',
        '[plugins."' + pluginId + '".mcp_servers.' + server + ']',
        'default_tools_approval_mode = "writes"',
      ].join('\n')
    );
    client = start(executable('codex'), ['app-server', '--stdio'], home, {
      SSL_CERT_FILE: certFile,
      CODEX_CA_CERTIFICATE: certFile,
    });
    const rpc = await appServer(client);
    const install = await rpc('plugin/install', selection);
    assert.equal(install.authPolicy, 'ON_INSTALL');
    const { plugin } = await rpc('plugin/read', selection);
    assert.equal(plugin.summary.id, pluginId);
    assert.ok(plugin.summary.installed && plugin.summary.enabled);
    await rpc('config/mcpServer/reload', {});
    const before = await rpc('mcpServerStatus/list', {
      detail: 'toolsAndAuthOnly',
    });
    const link = before.data.find(({ name }) => name === server);
    assert.equal(link?.authStatus, 'notLoggedIn');
    assert.deepEqual(Object.keys(link.tools), []);
    const grant = {
      resource,
      userId: member.principal.userId,
      id: credentialId,
    };
    await login(
      rpc,
      client,
      settings,
      fixture,
      { ...grant, scopes: ['vault:read'] },
      false
    );
    await login(
      rpc,
      client,
      settings,
      fixture,
      { ...grant, scopes: ['vault:read', 'vault:suggest'] },
      true
    );
    await rpc('config/mcpServer/reload', {});
    const call = await toolCalls(
      rpc,
      home,
      server,
      [
        'get_article',
        'get_article_section',
        'search_vault',
        'submit_article',
        'submit_update',
      ],
      'oAuth',
      'coding-vault:coding-vault'
    );
    const allowed = await call('search_vault', { mode: 'spaces' });
    assert.deepEqual(
      allowed.results.map((item) => item.spaceId),
      [spaceId]
    );
    const input = example(spaceId);
    for (const choice of ['cancel', 'accept']) {
      await scripted.turn(client, rpc, home, {
        tool: 'submit_article',
        args: input,
        choice,
        onPrompt() {
          assert.deepEqual(writes, []);
        },
      });
      assert.deepEqual(writes, choice === 'cancel' ? [] : [input.requestId]);
    }
    const receipt = await call('submit_article', input);
    assert.equal(receipt.status, 'pending_review');
    assert.deepEqual(await call('submit_article', input), receipt);
    await connection(member, {
      action: 'restrict',
      credentialId,
      target: input.target,
      remove: 'suggest',
    });
    const reduced = await call('search_vault', { mode: 'spaces' });
    assert.equal(reduced.results[0].canSuggest, false);
    assert.equal(reduced.results[0].canRead, true);
    assert.deepEqual(await call('submit_article', example(spaceId)), {
      error: 'not_found',
    });
    await rpc('plugin/uninstall', { pluginId: plugin.summary.id });
    const removed = await rpc('plugin/read', selection);
    assert.equal(removed.plugin.summary.installed, false);
    await rpc('config/mcpServer/reload', {});
    const after = await rpc('mcpServerStatus/list', {
      detail: 'toolsAndAuthOnly',
    });
    assert.ok(!after.data.some(({ name }) => name === server));
    console.log(
      'Verified portable plugin installation, read-only discovery, denial, consent, write prompts, cancellation, retry, restriction and removal'
    );
  } finally {
    if (client) {
      client.stop();
      await client.exit;
    }
    if (scripted) await scripted.stop();
    await connection(member, { action: 'revoke', credentialId });
  }
}

export async function testInstalledPlugin(context) {
  const cwd = await mkdtemp(join(tmpdir(), 'vault-plugin-login-'));
  try {
    const home = join(cwd, 'home');
    await mkdir(home);
    const { certFile, tls } = await loopbackTls(cwd);
    const fixture = authorizationFixture({ cimd: true });
    const writes = [];
    const onMessage = ({ method, params }) => {
      if (method === 'tools/call' && params.name.startsWith('submit_'))
        writes.push(params.arguments.requestId);
    };
    await withFixtureIssuer(
      ({ settings }) =>
        withLocalAgent(
          context,
          (origin) =>
            exercise(context, origin, settings, fixture, {
              home,
              certFile,
              writes,
            }),
          { ...settings, tls, onMessage }
        ),
      { handle: fixture.handle, client: clientId }
    );
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
