import { randomUUID } from 'node:crypto';
import process from 'node:process';
import { createInterface } from 'node:readline';

import { serve } from 'bun';

import { pilotAuthenticator } from './bearer';
import { handlePilotMcp } from './http';
import { memoryPilot } from './workspace';

const port = 39891;
const origin = 'http://127.0.0.1:' + port;
const pilot = memoryPilot();
const id = randomUUID();
pilot.setMode(id, 'review');
const store = pilot.connect(id);
const authenticate = pilotAuthenticator(process.argv[2] ?? '', store);
const server = serve({
  port,
  hostname: '127.0.0.1',
  development: false,
  maxRequestBodySize: 16 * 1024,
  fetch: (request) => handlePilotMcp(request, { origin, authenticate }),
});

console.log('Synthetic Vault pilot at ' + origin + '/mcp');
console.log(
  'Start in review mode. Enter read, review, release, status or revoke.'
);
const terminal = createInterface({ input: process.stdin });
const lifetime = setTimeout(() => terminal.close(), 30 * 60 * 1000);
terminal.on('line', async (line) => {
  if (terminal.closed) return;
  const command = line.trim();
  if (command === 'revoke') return terminal.close();
  if (command === 'status') {
    const snapshot = await store.load();
    if (snapshot) console.log('Submissions', snapshot.changes.length);
  } else if (['read', 'review', 'release'].includes(command)) {
    pilot.setMode(id, command);
    console.log('Mode', command);
  } else {
    console.log('Enter read, review, release, status or revoke.');
  }
});
terminal.on('close', () => {
  clearTimeout(lifetime);
  pilot.setMode(id, 'revoked');
  process.stdin.pause();
  server.stop(true);
});
