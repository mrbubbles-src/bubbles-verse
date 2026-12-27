import assert from 'node:assert/strict';
import test from 'node:test';

// Opt in after a deployment. A local Next build cannot verify host routing.
const origin = process.env.APP_GUIDE_ORIGIN;
if (!origin)
  throw new Error('Set APP_GUIDE_ORIGIN to the deployed app origin.');

async function read(path, accept) {
  const response = await fetch(new URL(path, origin), {
    headers: { accept },
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, 200, path);
  const type = response.headers.get('content-type')?.split(';')[0];
  assert.equal(type, accept, path + ' returned ' + type);
  return { headers: response.headers, text: await response.text() };
}

for (const language of ['de', 'en']) {
  test(language + ' has distinct HTML and Markdown documents', async () => {
    const home = '/' + language;
    const guide = home + '/guide.md';
    const page = await read(home, 'text/html');
    assert.match(page.text, new RegExp('<html[^>]* lang="' + language + '"'));
    assert.doesNotMatch(page.headers.get('x-robots-tag') ?? '', /noindex/i);
    const links = page.text.match(/<link\b[^>]*>/gi) ?? [];
    const alternate = links.find((link) =>
      link.includes('type="text/markdown"')
    );
    assert.ok(alternate?.includes('rel="alternate"'));
    const href = alternate.match(/href="([^"]+)"/)?.[1];
    assert.ok(href);
    assert.equal(new URL(href, origin).pathname, guide);

    const document = await read(guide, 'text/markdown');
    assert.equal(document.headers.get('content-language'), language);
    assert.match(document.headers.get('x-robots-tag') ?? '', /noindex/i);
    assert.match(document.text, /^# /);
    const legacy = await fetch(new URL(home + '/index.md', origin), {
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(legacy.status, 308);
    assert.equal(
      new URL(legacy.headers.get('location'), origin).pathname,
      guide
    );
    await legacy.body?.cancel();
    await read(home, 'text/html');
  });
}
