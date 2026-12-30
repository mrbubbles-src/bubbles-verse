import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { unzipSync } from 'fflate';

import { executable, start } from '../test-helpers/local-codex.mjs';
import { pluginArchive } from './archive';

const cwd = await mkdtemp(join(tmpdir(), 'vault-package-'));
let client;
try {
  const settings = JSON.parse(
    await readFile(new URL('./portable.example.json', import.meta.url), 'utf8')
  );
  const files = unzipSync(await pluginArchive(settings));
  const name = 'coding-vault';
  const paths = ['mcp.json', 'plugin.json', 'skills/coding-vault/SKILL.md'];
  assert.deepEqual(Object.keys(files).sort(), paths);
  for (const path of paths) {
    const target = join(cwd, 'plugins', name, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, files[path]);
  }
  const marketplacePath = join(cwd, '.agents/plugins/marketplace.json');
  await mkdir(dirname(marketplacePath), { recursive: true });
  await writeFile(
    marketplacePath,
    JSON.stringify({
      name: 'vault-fixture',
      plugins: [
        {
          name,
          source: { source: 'local', path: './plugins/' + name },
          policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
          category: 'Productivity',
        },
      ],
    })
  );
  client = start(executable('codex'), ['app-server', '--stdio'], cwd);
  const send = (obj) => client.send(JSON.stringify({ jsonrpc: '2.0', ...obj }));
  const request = async (id, method, params) => {
    send({ id, method, params });
    for (;;) {
      const message = JSON.parse(await client.line());
      if (message.id !== id) continue;
      assert.ok(!message.error, message.error?.message);
      return message.result;
    }
  };
  await request(1, 'initialize', {
    clientInfo: { name: 'vault_package_check', version: '0.1.0' },
    capabilities: { experimentalApi: true },
  });
  send({ method: 'initialized' });
  const { plugin } = await request(2, 'plugin/read', {
    marketplacePath,
    pluginName: name,
  });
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
