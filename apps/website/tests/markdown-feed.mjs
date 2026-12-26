import assert from 'node:assert/strict';
import { once } from 'node:events';
import { cp, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';

// Exercise the compiled App Router. Calling GET directly skips prerendering and
// cannot reproduce a 500 when the feed switches to its short retry lifetime.
test('Markdown survives publication, withdrawal, outage and recovery', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'website-feed-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  // Simulate requests with no reusable instance memory. Next's remote handler
  // still uses its built-in local fallback here, without contacting Vercel.
  await cp('next.config.ts', join(dir, 'website.config.ts'));
  await writeFile(
    join(dir, 'next.config.ts'),
    `import configure from './website.config';
    export default async (phase: string) => ({
      ...await configure(phase),
      cacheHandlers: { default: require.resolve('./no-storage.cjs') },
    });`
  );
  await writeFile(
    join(dir, 'no-storage.cjs'),
    `module.exports = {
      async get() {}, async set() {}, async refreshTags() {},
      async getExpiration() { return 0 }, async updateTags() {}
    };`
  );
  await cp('.next', join(dir, '.next'), {
    recursive: true,
    filter: (path) => !['cache', 'dev'].includes(relative('.next', path)),
  });
  await symlink(resolve('node_modules'), join(dir, 'node_modules'), 'junction');

  const secret = 'local-test-only-'.repeat(3);
  const dashboard = 'https://dashboard.invalid';
  Object.assign(process.env, {
    NODE_ENV: 'production',
    VERCEL: '1',
    VERCEL_ENV: 'production',
    VERCEL_TARGET_ENV: 'production',
    WEBSITE_PROJECTS_ENABLED: '1',
    WEBSITE_SYNC_SECRET: secret,
    DASHBOARD_ORIGIN: dashboard,
  });
  const send = globalThis.fetch;
  const reads = [];
  let edition;
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input.url ?? input);
    assert.equal(url.origin, dashboard);
    assert.equal(url.pathname, '/api/website/projects');
    const language = url.searchParams.get('lang');
    reads.push(language);
    if (edition === 'outage') return new Response(null, { status: 503 });
    const entry = {
      id: 'test-entry',
      title: 'Fixture ' + language + ' ' + edition,
      description: 'Example',
      periodLabel: '2020',
    };
    return Response.json({
      stage: 'production',
      language,
      projects: [],
      mascots: [],
      career: edition === 'withdrawn' ? [] : [entry],
    });
  });

  const { default: next } = await import('next');
  const app = next({ dev: false, dir });
  t.after(() => app.close());
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;

  for (edition of ['initial', 'updated', 'withdrawn', 'outage', 'recovered']) {
    reads.length = 0;
    const refresh = await send(origin + '/api/projects/revalidate', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + secret,
        'x-website-stage': 'production',
      },
      redirect: 'error',
    });
    assert.equal(refresh.status, 204);
    for (const lang of ['de', 'en']) {
      for (const path of ['/' + lang + '.md', '/' + lang]) {
        const response = await send(origin + path, {
          headers: { accept: 'text/markdown' },
          redirect: 'error',
        });
        const label = edition + ' ' + path;
        assert.equal(response.status, 200, label);
        assert.match(response.headers.get('content-type'), /^text\/markdown/);
        assert.equal(response.headers.get('content-language'), lang);
        const body = await response.text();
        assert.match(body, /^# Manuel Fahrenholz/);
        assert.doesNotMatch(body, /Rheinblick|Abendrunde/);
        const empty = edition === 'withdrawn' || edition === 'outage';
        assert.deepEqual(
          body.match(/Fixture \w+ \w+/g) ?? [],
          empty ? [] : ['Fixture ' + lang + ' ' + edition],
          label
        );
      }
    }
    // Both Markdown URLs should use the same cached publication per language.
    assert.deepEqual(reads, ['de', 'en'], edition);
  }
});
