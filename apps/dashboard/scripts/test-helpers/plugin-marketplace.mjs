import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { unzipSync } from 'fflate';

import { pluginArchive } from '../vault-plugin/archive';

export const marketplaceName = 'vault-fixture';

/** Only the archive built in memory for this test can enter this temporary marketplace. */
export async function pluginFixture(cwd, settings) {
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
      name: marketplaceName,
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
  return { marketplacePath, pluginName: name };
}
