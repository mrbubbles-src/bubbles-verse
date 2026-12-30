import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';

import { connect, executable, start } from '../test-helpers/local-codex.mjs';
import { connection } from './knowledge-credentials.mjs';
import { withLocalAgent } from './knowledge-http.mjs';
import { withFixtureIssuer } from './knowledge-issuer.mjs';
import { authorizationFixture } from './knowledge-pkce.mjs';
import { example } from './knowledge-submissions.mjs';

const server = 'coding_vault';

async function login(cwd, settings, grant, fixture, allow) {
  const child = spawn(
    executable('codex'),
    ['mcp', 'login', server, '--no-browser'],
    {
      cwd,
      env: {
        HOME: cwd,
        CODEX_HOME: cwd,
        PATH: dirname(process.execPath) + ':/usr/bin:/bin',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    }
  );
  const timer = setTimeout(() => child.kill('SIGKILL'), 15000);
  let text = '';
  let answered = false;
  let failure;
  const onData = (data) => {
    if (answered) return;
    text += data.toString();
    const url = text
      .split(/\r?\n/)
      .slice(0, -1)
      .find((line) => line.trim().startsWith(settings.issuer + '/authorize?'));
    if (!url) return;
    answered = true;
    try {
      const callback = fixture.consent(url.trim(), settings, grant, allow);
      child.stdin.write(callback + '\n');
    } catch (error) {
      failure = error;
      child.kill('SIGKILL');
    }
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  try {
    const [exit] = await once(child, 'close');
    if (failure) throw failure;
    assert.ok(
      answered,
      'Codex did not offer the expected loopback authorization URL'
    );
    assert.notEqual(
      exit,
      null,
      'Codex did not complete the simulated consent flow'
    );
    assert.equal(exit === 0, allow, 'Unexpected login result');
    assert.equal(fixture.exchanged(), allow);
  } finally {
    clearTimeout(timer);
  }
}

async function exercise(context, origin, settings, fixture) {
  const { member, spaceId } = context;
  const { credentialId } = await connection(member, {
    action: 'issue',
    label: 'Synthetic OAuth client',
    audience: 'mcp_oauth',
    assignments: [{ spaceId, actions: ['read', 'suggest'] }],
  });
  const cwd = await mkdtemp(join(tmpdir(), 'vault-oauth-'));
  let client;
  try {
    await mkdir(join(cwd, 'skills'));
    await cp(
      new URL('../../../../.agents/skills/coding-vault/', import.meta.url),
      join(cwd, 'skills/coding-vault'),
      { recursive: true }
    );
    const resource = origin + '/api/mcp';
    const scopes = ['vault:read', 'vault:suggest'];
    const grant = {
      resource,
      scopes,
      userId: member.principal.userId,
      id: credentialId,
    };
    await writeFile(
      join(cwd, 'config.toml'),
      [
        'mcp_oauth_credentials_store = "file"',
        '[mcp_servers.' + server + ']',
        'url = "' + resource + '"',
        'oauth_resource = "' + resource + '"',
        'oauth.client_id = "' + settings.client + '"',
        'scopes = ' + JSON.stringify(scopes),
      ].join('\n')
    );
    await login(cwd, settings, grant, fixture, false);
    await login(cwd, settings, grant, fixture, true);
    // A broader Vault grant after consent must not widen a refreshed token.
    await connection(context.owner, {
      action: 'set_release',
      credentialId,
      spaceId,
      enabled: true,
    });
    await delay(fixture.initialLifetime * 1000);
    client = start(executable('codex'), ['app-server', '--stdio'], cwd);
    const call = await connect(
      client,
      cwd,
      server,
      [
        'get_article',
        'get_article_section',
        'search_vault',
        'submit_article',
        'submit_update',
      ],
      'oAuth'
    );
    const spaces = await call('search_vault', { mode: 'spaces' });
    assert.equal(fixture.renewals(), 1);
    assert.deepEqual(
      spaces.results.map((space) => space.spaceId),
      [spaceId]
    );
    assert.equal(spaces.results[0].canRelease, false);
    const input = example(spaceId);
    const submitted = await call('submit_article', input);
    assert.equal(submitted.status, 'pending_review');
    assert.deepEqual(await call('submit_article', input), submitted);
    console.log(
      'Verified Codex OAuth denial, PKCE, automatic refresh and unchanged consent after a broader live grant'
    );
  } finally {
    if (client) {
      client.stop();
      await client.exit;
    }
    await rm(cwd, { recursive: true, force: true });
    await connection(member, { action: 'revoke', credentialId });
  }
}

export function testCodexOAuth(context) {
  const fixture = authorizationFixture({ refresh: true });
  return withFixtureIssuer(
    ({ settings }) =>
      withLocalAgent(
        context,
        (origin) => exercise(context, origin, settings, fixture),
        settings
      ),
    { handle: fixture.handle }
  );
}
