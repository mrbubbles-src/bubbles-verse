import assert from 'node:assert/strict';
import process from 'node:process';
import test from 'node:test';

import { JSDOM } from 'jsdom';

const site = 'https://mrbubbles-src.dev';
const origin = process.env.WEBSITE_TEST_ORIGIN ?? 'http://127.0.0.1:31743';
const indexing = process.env.WEBSITE_INDEXING_ENABLED === 'true';
const languages = ['de', 'en'];

/** Use ordinary HTTP without credentials or client JS, and inspect redirects before following. */
async function read(path, accept = '*/*', options = {}) {
  const response = await fetch(new URL(path, origin), {
    redirect: 'manual',
    method: options.head ? 'HEAD' : 'GET',
    headers: {
      accept,
      'accept-language': options.language ?? 'de',
      ...options.headers,
    },
  });
  assert.equal(response.status, options.status ?? 200, path + ' · ' + accept);
  assert.equal(
    response.headers.has('set-cookie'),
    false,
    path + ' sets a cookie'
  );
  const text = await response.text();
  if (options.head) assert.equal(text, '');
  return { headers: response.headers, text };
}

/** A shared cache must either distinguish formats or revalidate before serving a document. */
function verifyCache(headers) {
  const fields = headers.get('vary')?.toLowerCase().split(/,\s*/);
  if (!fields?.includes('accept')) {
    assert.match(headers.get('cache-control') ?? '', /no-store|no-cache/);
  }
}

test('robots and sitemap agree with the requested release mode', async () => {
  const { text } = await read('/robots.txt');
  assert.match(text, /user-agent:\s*\*/i);
  const sitemap = await read('/sitemap.xml');
  assert.match(sitemap.headers.get('content-type'), /xml/);
  const xml = new JSDOM(sitemap.text, { contentType: 'text/xml' }).window
    .document;
  const urls = Array.from(
    xml.querySelectorAll('url > loc'),
    (node) => node.textContent
  );
  if (!indexing) {
    assert.match(text, /disallow:\s*\//i);
    assert.deepEqual(urls, []);
    return;
  }
  assert.match(text, /^Allow:\s*\/$/im);
  assert.ok(text.includes(site + '/sitemap.xml'));
  assert.deepEqual(urls, [site + '/de', site + '/en']);
  for (const entry of xml.querySelectorAll('url')) {
    assert.match(
      entry.querySelector('lastmod').textContent,
      /^\d{4}-\d{2}-\d{2}/
    );
    assert.equal(entry.querySelectorAll('[hreflang]').length, 3);
  }
});

test('the text index links both profiles and uses a real social card', async () => {
  const index = await read('/llms.txt');
  assert.match(index.headers.get('content-type'), /^text\/plain/);
  assert.match(index.text, /^# Manuel Fahrenholz · MrBubbles\n\n> /);
  for (const lang of languages)
    assert.ok(index.text.includes(site + '/' + lang + '.md'));
  const icon = await read('/web-app-manifest-512x512.png', 'image/png', {
    head: true,
  });
  assert.match(icon.headers.get('content-type'), /^image\/png/);
});

for (const lang of languages) {
  const path = '/' + lang;
  const canonical = site + path;

  test(
    lang + ' · content, identity and contacts are in the initial HTML',
    async () => {
      const { headers, text } = await read(path, 'text/html');
      verifyCache(headers);
      assert.match(headers.get('link'), /llms\.txt.*describedby/);
      const doc = new JSDOM(text).window.document;
      assert.equal(doc.documentElement.lang, lang);
      assert.equal(doc.querySelectorAll('main h1').length, 1);
      assert.equal(
        doc.querySelectorAll('head meta[name="is-agentic-site-type"]').length,
        1
      );
      const robots = doc.querySelector('meta[name="robots"]').content;
      assert.equal(robots.includes('noindex'), !indexing);
      assert.equal(doc.querySelector('link[rel="canonical"]').href, canonical);
      assert.equal(
        doc.querySelector('link[rel="alternate"][type="text/markdown"]').href,
        canonical + '.md'
      );
      assert.equal(
        doc.querySelector('meta[property="og:url"]').content,
        canonical
      );
      assert.ok(
        doc
          .querySelector('meta[property="og:image"]')
          .content.startsWith(site + '/')
      );
      const schema = JSON.parse(
        doc.querySelector('script[type="application/ld+json"]').textContent
      );
      assert.equal(schema['@type'], 'ProfilePage');
      assert.equal(schema.mainEntity['@type'], 'Person');
      assert.equal(schema.mainEntity.alternateName, 'MrBubbles');
      assert.equal(schema.url, canonical);
      assert.ok(doc.querySelector('main a[href^="mailto:"]'));
      assert.ok(doc.querySelector('footer'));
      assert.doesNotMatch(
        doc.querySelector('main').textContent,
        /Rheinblick|Abendrunde/
      );
      assert.ok(doc.querySelector('main').textContent.trim().length > 150);
    }
  );

  test(
    lang +
      ' · aliases and negotiation return one profile, independent of order',
    async () => {
      const md = await read(path + '.md');
      assert.match(md.headers.get('content-type'), /^text\/markdown/);
      assert.ok(
        md.headers.get('link').includes('<' + canonical + '>; rel="canonical"')
      );
      assert.doesNotMatch(
        md.text,
        /Rheinblick|Abendrunde|\{mascot\}|\+49|<script/
      );
      const root = await read('/', 'text/markdown', { language: lang });
      assert.match(root.headers.get('vary'), /accept-language/i);
      assert.equal(root.text, md.text);
      if (lang === 'de') assert.equal((await read('/index.md')).text, md.text);
      const redirect = await read('/?ref=test', 'text/html', {
        status: 307,
        language: lang,
      });
      assert.equal(
        new URL(redirect.headers.get('location'), origin).pathname,
        path
      );
      assert.match(redirect.headers.get('location'), /\?ref=test$/);
      for (const accept of [
        'text/markdown',
        'text/html',
        'text/markdown;q=0,*/*',
        'text/markdown, text/html',
      ]) {
        const expected =
          accept.startsWith('text/markdown') && !accept.includes('q=0')
            ? 'text/markdown'
            : 'text/html';
        const result = await read(path, accept);
        verifyCache(result.headers);
        assert.ok(result.headers.get('content-type').startsWith(expected));
        if (expected === 'text/markdown') assert.equal(result.text, md.text);
        const head = await read(path, accept, { head: true });
        assert.ok(head.headers.get('content-type').startsWith(expected));
      }
      await read(path, 'application/json', { status: 406 });
    }
  );

  test(
    lang + ' · draft legal pages remain noindex and errors have recovery links',
    async () => {
      for (const slug of lang === 'de'
        ? ['impressum', 'datenschutz']
        : ['legal-notice', 'privacy']) {
        const page = await read(path + '/' + slug, 'text/html');
        const doc = new JSDOM(page.text).window.document;
        assert.match(
          doc.querySelector('meta[name="robots"]').content,
          /noindex/
        );
        assert.equal(doc.querySelector('link[type="text/markdown"]'), null);
      }
      await read(path + '/missing', 'text/html', { status: 404 });
      const result = await read(path + '/missing', 'text/markdown', {
        status: 404,
      });
      assert.match(result.headers.get('cache-control'), /no-store/);
      assert.ok(result.text.includes(site + '/llms.txt'));
    }
  );
}
