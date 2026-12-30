import { readFile, writeFile } from 'node:fs/promises';
import process from 'node:process';

import { pluginArchive } from './archive';

const [config, destination, ...extra] = process.argv.slice(2);
if (!config || !destination?.endsWith('.zip') || extra.length) {
  console.error(
    'Usage: bun run vault:plugin <public-settings.json> <new-archive.zip>'
  );
  process.exitCode = 1;
} else {
  try {
    const settings = JSON.parse(await readFile(config, 'utf8'));
    const bytes = await pluginArchive(settings);
    await writeFile(destination, bytes, { flag: 'wx', mode: 0o600 });
    console.log('Created the local Coding Vault plugin archive.');
  } catch {
    console.error(
      'Could not package the plugin. Check the public settings, skill and unused output path.'
    );
    process.exitCode = 1;
  }
}
