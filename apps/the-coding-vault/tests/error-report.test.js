import process from 'node:process';

import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';

import { POST } from '../app/api/error/report-error/route';

const initialWebhook = process.env.DISCORD_WEBHOOK_URL;
let send;
beforeEach(() => {
  send = spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(null, { status: 204 })
  );
  process.env.DISCORD_WEBHOOK_URL = 'https://invalid.example.test/vault';
});
afterEach(() => {
  if (initialWebhook === undefined) delete process.env.DISCORD_WEBHOOK_URL;
  else process.env.DISCORD_WEBHOOK_URL = initialWebhook;
  mock.restore();
});

/** Exercise the in-process handler with local JSON and a mocked delivery service. */
function submit(data, site = 'same-origin') {
  return POST(
    new Request('https://vault.example.test/api/error/report-error', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': site },
      body: JSON.stringify(data),
    })
  );
}

test('forwards a fixed notice and optional numeric digest without mentions', async () => {
  expect((await submit({ digest: '456' })).status).toBe(200);
  expect(send).toHaveBeenCalledTimes(1);
  const [url, options] = send.mock.calls[0];
  expect(url).toBe('https://invalid.example.test/vault');
  expect(JSON.parse(options.body)).toEqual({
    content:
      'The Coding Vault konnte eine öffentliche Seite nicht laden. Fehlernummer 456.',
    allowed_mentions: { parse: [] },
  });
});

test('rejects free text, traces and remote submissions before transport', async () => {
  for (const data of [
    { digest: 'not-numeric' },
    { stack: 'details' },
    { message: 'example' },
    { cause: { context: 'private' } },
  ]) {
    expect((await submit(data)).status).toBe(400);
  }
  expect((await submit({}, 'cross-site')).status).toBe(403);
  expect(send).not.toHaveBeenCalled();
});

test('never acknowledges a missing, disconnected or unsuccessful webhook', async () => {
  send
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockRejectedValueOnce(new Error('offline'));
  expect((await submit({})).status).toBe(503);
  expect((await submit({})).status).toBe(503);
  delete process.env.DISCORD_WEBHOOK_URL;
  expect((await submit({})).status).toBe(503);
  expect(send).toHaveBeenCalledTimes(2);
});
