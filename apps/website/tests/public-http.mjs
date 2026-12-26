import assert from 'node:assert/strict';
import process from 'node:process';
import test from 'node:test';

import { JSDOM } from 'jsdom';

const site = 'https://mrbubbles-src.dev';
const origin = process.env.WEBSITE_TEST_ORIGIN ?? 'http://127.0.0.1:31743';
const local = ['127.0.0.1', 'localhost', '[::1]'].includes(
  new URL(origin).hostname
);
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
  const fields = new Set(headers.get('vary')?.toLowerCase().split(/,\s*/));
  const html = headers.get('content-type')?.startsWith('text/html');
  if (html) {
    for (const field of [
      'rsc',
      'next-router-state-tree',
      'next-router-prefetch',
      'next-router-segment-prefetch',
    ]) {
      assert.ok(fields.has(field), 'Vary must preserve ' + field);
    }
  }
  // Only a local next start lacks the outgoing response transform.
  if (!html || !local) {
    assert.ok(
      fields.has('accept'),
      'Vary must list Accept, independently of Accept-Encoding'
    );
  }
  if (!fields.has('accept') || !html) {
    const policy = headers.get('cache-control') ?? '';
    assert.match(
      policy,
      /private|no-store/i,
      'Keep negotiated documents out of shared caches'
    );
    assert.match(policy, /no-store|no-cache/i);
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

test('the text index links both profiles and the manifest icon exists', async () => {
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

test('the public cards and stable signature addresses serve real PNGs without cookies', async () => {
  for (const [path, width, height] of [
    ['/api/og/de', 1200, 630],
    ['/api/og/en', 1200, 630],
    ['/srcicon.png', 128, 128],
    ['/logo-og.png', undefined, 192],
  ]) {
    const response = await fetch(new URL(path, origin), {
      redirect: 'manual',
      headers: { accept: 'image/png' },
    });
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.has('set-cookie'), false);
    assert.match(response.headers.get('content-type'), /^image\/png/);
    const bytes = new DataView(await response.arrayBuffer());
    assert.equal(bytes.getUint32(0), 0x89504e47);
    assert.equal(bytes.getUint32(4), 0x0d0a1a0a);
    if (width) assert.equal(bytes.getUint32(16), width);
    else assert.ok(bytes.getUint32(16) > height);
    assert.equal(bytes.getUint32(20), height);
  }
  await read('/api/og/fr', 'image/png', { status: 404 });
});

test('ordinary crawler requests can read the profile without login, cookies or scripts', async () => {
  for (const agent of [
    'ChatGPT-User',
    'OAI-SearchBot',
    'Claude-User',
    'Perplexity-User',
  ]) {
    const options = { headers: { 'user-agent': agent }, language: 'en-GB' };
    const redirect = await read('/', 'text/html', { ...options, status: 307 });
    const target = new URL(redirect.headers.get('location'), origin);
    assert.equal(target.pathname, '/en');
    const page = await read(target.pathname, 'text/html', options);
    const doc = new JSDOM(page.text).window.document;
    assert.equal(doc.documentElement.lang, 'en');
    assert.ok(doc.querySelector('main h1')?.textContent.includes('Manuel'));
    assert.ok(doc.querySelector('main a[href^="mailto:"]'));
    if (indexing) {
      assert.doesNotMatch(
        page.headers.get('x-robots-tag') ?? '',
        /noindex|\bnone\b/i
      );
    }
  }
});

test('missing top-level documents give visitors and agents a real recovery path', async () => {
  await read('/missing-public-profile', 'text/html', { status: 404 });
  const result = await read('/missing-public-profile', 'text/markdown', {
    status: 404,
  });
  assert.match(result.headers.get('content-type'), /^text\/markdown/);
  assert.match(result.headers.get('x-robots-tag'), /noindex/);
  for (const lang of languages)
    assert.ok(result.text.includes(site + '/' + lang + '.md'));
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
        doc.querySelector('head meta[name="is-agentic-site-type"]')?.content,
        'content'
      );
      for (const landmark of ['header', 'nav', 'main', 'footer'])
        assert.ok(doc.querySelector(landmark));
      assert.equal(doc.querySelectorAll('img:not([alt])').length, 0);
      assert.equal(headers.get('content-language'), lang);
      assert.equal(
        doc.querySelector('meta[property="og:type"]')?.content,
        'profile'
      );
      if (indexing) {
        assert.doesNotMatch(
          headers.get('x-robots-tag') ?? '',
          /noindex|\bnone\b/i
        );
      }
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
      const card = site + '/api/og/' + lang;
      assert.equal(
        doc.querySelector('meta[property="og:image"]').content,
        card
      );
      assert.equal(
        doc.querySelector('meta[name="twitter:image"]').content,
        card
      );
      assert.equal(
        doc.querySelector('meta[name="twitter:card"]').content,
        'summary_large_image'
      );
      const schema = JSON.parse(
        doc.querySelector('script[type="application/ld+json"]').textContent
      );
      assert.equal(schema['@type'], 'ProfilePage');
      assert.equal(schema.mainEntity['@type'], 'Person');
      assert.equal(schema.mainEntity.alternateName, 'MrBubbles');
      assert.equal(schema.url, canonical);
      assert.ok(doc.querySelector('main a[href^="mailto:"]'));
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
      verifyCache(root.headers);
      assert.match(root.headers.get('vary'), /accept-language/i);
      assert.equal(root.headers.get('content-language'), lang);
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
      for (const [accept, expected] of [
        ['text/markdown', 'text/markdown'],
        ['text/html', 'text/html'],
        ['*/*', 'text/html'],
        ['text/markdown;q=0,*/*', 'text/html'],
        ['text/markdown, text/html', 'text/markdown'],
        ['text/html;q=0.1, text/markdown;q=0.9', 'text/markdown'],
        ['text/markdown;q=0.2, text/html', 'text/html'],
      ]) {
        const result = await read(path, accept);
        verifyCache(result.headers);
        assert.ok(result.headers.get('content-type').startsWith(expected));
        if (expected === 'text/markdown') assert.equal(result.text, md.text);
        const head = await read(path, accept, { head: true });
        verifyCache(head.headers);
        assert.ok(head.headers.get('content-type').startsWith(expected));
      }
      await read(path, 'application/json', { status: 406 });
    }
  );

  test(
    lang + ' · draft legal pages remain noindex and errors have recovery links',
    async () => {
      const [imprint, privacy] =
        lang === 'de'
          ? ['impressum', 'datenschutz']
          : ['legal-notice', 'privacy'];
      const notices = new Set();
      for (const slug of [imprint, privacy]) {
        const page = await read(path + '/' + slug, 'text/html');
        const doc = new JSDOM(page.text).window.document;
        assert.match(
          doc.querySelector('meta[name="robots"]').content,
          /noindex/
        );
        assert.equal(doc.querySelector('link[type="text/markdown"]'), null);
        assert.ok(doc.querySelector('main h1'));
        assert.ok(
          doc.querySelector('main .orbit[aria-hidden="true"] .satellite')
        );
        assert.ok(doc.querySelector(`footer a[href="${path}/${privacy}"]`));
        if (slug === imprint) {
          for (const link of doc.querySelectorAll(
            'main nav[aria-labelledby="app-notices"] a'
          )) {
            notices.add(link.getAttribute('href'));
          }
        }
      }
      const prefix = '/' + privacy + '/';
      assert.ok(notices.delete(path + '/' + privacy));
      for (const app of [
        'teacherbuddy',
        'it-counts',
        'the-coding-vault',
        'dashboard',
      ]) {
        assert.ok(
          notices.has(path + prefix + app),
          app + ' missing from the legal notice'
        );
      }
      // Follow the directory so future apps automatically join the HTTP check.
      for (const url of notices) {
        assert.ok(url.startsWith(path + prefix));
        const response = await read(url, 'text/html');
        const doc = new JSDOM(response.text).window.document;
        assert.match(
          doc.querySelector('meta[name="robots"]').content,
          /noindex/
        );
        assert.equal(
          doc.querySelector('link[rel="canonical"]').href,
          site + url
        );
        assert.equal(doc.querySelectorAll('main').length, 1);
        assert.ok(doc.querySelector(`footer a[href="${path}/${imprint}"]`));
        assert.ok(doc.querySelector(`header a[href="${path}#kontakt"]`));
        const alternate = lang === 'de' ? '/en/privacy/' : '/de/datenschutz/';
        assert.ok(
          doc.querySelector(
            `header a[href="${alternate}${url.split('/').at(-1)}"]`
          )
        );
        assert.doesNotMatch(
          doc.querySelector('article').textContent,
          /Turnstile/
        );
      }
      await read(path + prefix + 'unknown', 'text/html', { status: 404 });
      await read(path + '/missing', 'text/html', { status: 404 });
      const result = await read(path + '/missing', 'text/markdown', {
        status: 404,
      });
      assert.match(result.headers.get('cache-control'), /no-store/);
      assert.ok(result.text.includes(site + '/llms.txt'));
    }
  );
}
