import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { appServer, executable, start } from '../test-helpers/local-codex.mjs';
import { pluginFixture } from '../test-helpers/plugin-marketplace.mjs';

const cwd = await mkdtemp(join(tmpdir(), 'vault-package-'));
let client;
try {
  const settings = JSON.parse(
    await readFile(new URL('./portable.example.json', import.meta.url), 'utf8')
  );
  const fixture = await pluginFixture(cwd, settings);
  const name = fixture.pluginName;
  client = start(executable('codex'), ['app-server', '--stdio'], cwd);
  const rpc = await appServer(client);
  const { plugin } = await rpc('plugin/read', fixture);
  assert.equal(plugin.summary.name, name);
  assert.equal(plugin.summary.installed, false);
  assert.deepEqual(
    plugin.skills.map((skill) => skill.name),
    [name + ':' + name]
  );
  assert.deepEqual(plugin.mcpServers, ['coding_vault']);
  console.log(
    'Codex recognized the bundled skill and remote MCP server without installation.'
  );
} finally {
  if (client) {
    client.stop();
    await client.exit;
  }
  await rm(cwd, { recursive: true, force: true });
}
