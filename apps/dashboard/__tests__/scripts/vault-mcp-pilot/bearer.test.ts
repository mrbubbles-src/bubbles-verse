import { createHash, randomBytes } from 'node:crypto';

import { expect, it } from 'vitest';

import { pilotAuthenticator } from '@/scripts/vault-mcp-pilot/bearer';
import { memoryPilot } from '@/scripts/vault-mcp-pilot/workspace';

it('binds only the matching bearer token to a pilot connection', async () => {
  const token = randomBytes(32).toString('hex');
  const digest = createHash('sha256').update(token).digest('hex');
  const store = memoryPilot().connect('local');
  const authenticate = pilotAuthenticator(digest, store);
  const request = (authorization: string) =>
    new Request('http://127.0.0.1:39891/mcp', {
      headers: {
        authorization,
        cookie: 'token=' + token,
        'oai-authenticated-user-id': 'local',
      },
    });
  expect(() => pilotAuthenticator('', store)).toThrow('Invalid pilot digest');
  for (const header of [
    '',
    'Basic ' + token,
    'Bearer ' + digest,
    'Bearer ' + token + ', Bearer ' + token,
  ]) {
    expect(await authenticate(request(header))).toBeNull();
  }
  expect(await authenticate(request('Bearer ' + token))).toBe(store);
});
