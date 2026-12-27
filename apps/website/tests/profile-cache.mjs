import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import process from 'node:process';
import test from 'node:test';

import { chromium } from 'playwright-core';

import config from '../vercel.json' with { type: 'json' };

const { origin, hostname } = new URL(
  process.env.WEBSITE_TEST_ORIGIN ?? 'http://127.0.0.1:31743'
);
const local = ['127.0.0.1', 'localhost', '[::1]'].includes(hostname);
const html = 'text/html';
const markdown = 'text/markdown';
const languages = ['de', 'en'];

// next start revalidates every time. Replay its actual documents with a fresh
// browser TTL so a missing Vary cannot hide behind an origin round trip.
async function warmProfiles(t) {
  const documents = new Map();
  for (const lang of languages) {
    for (const [method, accept] of [
      ['GET', html],
      ['GET', markdown],
      ['HEAD', html],
      ['HEAD', markdown],
    ]) {
      const path = '/' + lang;
      const response = await fetch(origin + path, {
        method,
        headers: { accept },
        redirect: 'error',
      });
      assert.equal(response.status, 200);
      const headers = new Headers({ 'Cache-Control': 'private, max-age=60' });
      for (const key of ['content-type', 'content-language', 'vary']) {
        assert.ok(response.headers.has(key), path + ' missing ' + key);
        headers.set(key, response.headers.get(key));
      }
      for (const route of config.routes) {
        if (
          !route.continue ||
          !route.methods?.includes(method) ||
          !new RegExp(route.src).test(path)
        )
          continue;
        for (const transform of route.transforms ?? []) {
          if (
            transform.type === 'response.headers' &&
            transform.op === 'append'
          )
            headers.append(transform.target.key, transform.args);
        }
      }
      documents.set(method + path + accept, {
        headers: Object.fromEntries(headers),
        body: await response.text(),
      });
    }
  }

  let requests = 0;
  const server = createServer((request, response) => {
    if (request.url === '/robots.txt')
      return response
        .writeHead(200, { 'Content-Type': 'text/plain' })
        .end('ok');
    const key = request.method + request.url + request.headers.accept;
    const document = documents.get(key);
    if (!document) return response.writeHead(404).end();
    requests++;
    response.writeHead(200, document.headers).end(document.body);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    count: () => requests,
  };
}

async function readProfile({ path, accept, method }) {
  const res = await fetch(path, {
    method,
    headers: { accept },
    credentials: 'omit',
    redirect: 'error',
  });
  return {
    status: res.status,
    type: res.headers.get('content-type')?.split(';')[0],
    language: res.headers.get('content-language'),
    vary: res.headers.get('vary')?.toLowerCase().split(/,\s*/),
    body: await res.text(),
  };
}

async function checkSwitch(t, browser, { url, count }, lang, first, second) {
  // Each order starts with an empty cache. Playwright request routing would disable it.
  const page = await browser.newPage({ serviceWorkers: 'block' });
  t.after(() => page.close());
  const seed = await page.goto(url + '/robots.txt');
  assert.equal(seed.status(), 200);
  assert.equal(new URL(page.url()).origin, url);
  const path = '/' + lang;
  let previous;
  for (const [method, accept] of [
    ['GET', first],
    ['GET', first],
    ['GET', second],
    ['GET', second],
    ['GET', first],
    ['HEAD', second],
    ['HEAD', first],
    ['HEAD', second],
  ]) {
    const before = count?.();
    const result = await page.evaluate(readProfile, { path, accept, method });
    assert.equal(result.status, 200);
    assert.equal(result.type, accept);
    assert.equal(result.language, lang);
    if (method === 'HEAD') {
      assert.equal(result.body, '');
    } else if (accept === html) {
      assert.ok(result.body.includes('<html lang="' + lang + '"'));
    } else {
      assert.ok(result.body.startsWith('# Manuel Fahrenholz'));
      assert.ok(
        result.body.includes('](https://mrbubbles-src.dev' + path + ')')
      );
    }
    if (count && accept === previous)
      assert.equal(count(), before, 'repeat ' + accept + ' hit the server');
    previous = accept;
    if (!local)
      assert.ok(result.vary?.includes('accept'), 'Missing Vary: Accept');
  }
}

test('profile format survives reuse of the same URL in Chromium', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const targets = [{ url: origin }];
  if (local) targets.push(await warmProfiles(t));

  for (const target of targets) {
    const label = target.count ? 'warm' : 'origin';
    for (const lang of languages) {
      for (const [first, second] of [
        [html, markdown],
        [markdown, html],
      ]) {
        await t.test(label + ' /' + lang + ' from ' + first, (t) =>
          checkSwitch(t, browser, target, lang, first, second)
        );
      }
    }
  }
});
