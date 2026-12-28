// @vitest-environment node

import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';

import { renderToReadableStream } from 'react-dom/server';
import { afterAll, expect, it, vi } from 'vitest';

import { generateStaticParams } from '@/app/[lang]/[slug]/page';
import RootLayout from '@/app/[lang]/layout';
import Page from '@/app/[lang]/page';
import { HomePage } from '@/components/home-page';
import { SiteDocument } from '@/components/site-document';
import { legalPageFor, paths } from '@/data/languages';
import { profileMarkdown } from '@/data/markdown';
import { getWebsiteContent, visibleSections } from '@/data/website-content';
import { getDictionary, routeLanguage } from '@/i18n/dictionaries';
import { config, proxy } from '@/proxy';

// Next exposes Node's request storage before loading any server modules.
vi.hoisted(async () => {
  const { AsyncLocalStorage } = await import('node:async_hooks');
  vi.stubGlobal('AsyncLocalStorage', AsyncLocalStorage);
});
afterAll(() => vi.unstubAllGlobals());

const routeLang = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next/root-params', () => ({ lang: routeLang }));
const tags = vi.hoisted(() => vi.fn());
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: tags }));

it.each([
  ['de-CH,de;q=0.8,en;q=0.4', '/de'],
  ['en-GB,de;q=0.8', '/en'],
  ['fr-FR, de;q=0.4, en-US;q=0.8', '/en'],
  ['en;q=0,de;q=0.5', '/de'],
  ['es,fr', '/de'],
  ['*', '/de'],
  ['', '/de'],
])(
  'negotiates %s at the entry point, preserving any query',
  (header, expected) => {
    const request = new NextRequest('https://mrbubbles-src.dev/?ref=github', {
      headers: header ? { 'accept-language': header } : {},
    });
    const result = proxy(request);
    expect(result.status).toBe(307);
    expect(result.headers.get('location')).toBe(
      `https://mrbubbles-src.dev${expected}?ref=github`
    );
    expect(result.headers.get('vary')).toBe('Accept-Language, Accept');
    expect(result.headers.get('cache-control')).toContain('no-store');
  }
);

it('negotiates documents while leaving assets, metadata and framework transport alone', () => {
  const matches = (url: string) =>
    unstable_doesMiddlewareMatch({ config, url });
  expect(matches('/')).toBe(true);
  for (const { imprint, privacy } of Object.values(paths)) {
    for (const url of [imprint, privacy]) {
      expect(matches(url)).toBe(true);
      const response = proxy(
        new NextRequest(new URL(url, 'https://mrbubbles-src.dev'))
      );
      expect(response.status).toBe(200);
      expect(response.headers.has('location')).toBe(false);
      expect(response.headers.has('x-middleware-rewrite')).toBe(false);
    }
  }
  for (const url of [
    paths.de.home,
    paths.en.home,
    '/fr',
    '/en.md',
    '/index.md',
    '/missing/page.md',
    '/page/unknown',
  ])
    expect(matches(url)).toBe(true);
  for (const url of [
    '/sitemap.xml',
    '/robots.txt',
    '/llms.txt',
    '/api/private.md',
    '/_next/static/bundle.js',
    '/favicon.ico',
    '/images/sky/earth.svg',
    '/manifest.json',
    '/_next/image',
    '/api/entries',
  ])
    expect(matches(url)).toBe(false);
});

it.each(['/de/privacy', '/en/impressum', '/de/missing'])(
  'returns a real 404 for %s before the loading boundary can flush',
  (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
    const response = proxy(
      new NextRequest(new URL(url, 'https://mrbubbles-src.dev'))
    );
    expect(response.status).toBe(404);
    expect(response.headers.get('x-middleware-rewrite')).toBe(
      'https://mrbubbles-src.dev/404'
    );
  }
);

it('rejects unknown languages and legal slugs from a different locale', () => {
  expect(() => routeLanguage('constructor')).toThrow();
  expect(() => routeLanguage('fr')).toThrow();
  expect(legalPageFor('de', 'privacy')).toBeUndefined();
  expect(legalPageFor('en', 'impressum')).toBeUndefined();
  expect(legalPageFor('de', 'datenschutz')).toBe('privacy');
  expect(legalPageFor('en', 'legal-notice')).toBe('imprint');
});

it('keeps interface translations and editorial records on the same locale and out of each other’s cache', async () => {
  for (const language of ['de', 'en'] as const) {
    const [dictionary, content] = await Promise.all([
      getDictionary(language),
      getWebsiteContent(language),
    ]);
    const german = language === 'de';
    expect(dictionary.intro.greeting).toBe(
      german ? 'Hey, ich bin' : 'Hey, I’m'
    );
    expect(content.projects[0]?.shortDescription).toContain(
      german ? 'Codebeispiele' : 'Code snippets'
    );
    expect(content.projects.map(({ id }) => id)).toEqual([
      'vault',
      'teacherbuddy',
      'it-counts',
      'faverelay',
      'generator',
    ]);
    expect(content.mascots[0]?.line).toContain(
      german ? 'Wer möchte' : 'Any volunteers'
    );
    expect(content.career.map(({ id }) => id)).toEqual([
      'novari',
      'dci',
      'dci-training',
      'family',
    ]);
    expect(content.career[3]).toMatchObject({
      title: german ? 'Unterstützung in der Familie' : 'Helping my family',
    });
    expect(content.career[3]).not.toHaveProperty('companyName');
    expect(tags).toHaveBeenLastCalledWith(
      'website:content',
      `website:content:${language}`
    );
  }
});

it('hides empty editorial destinations while keeping direct contact available', () => {
  expect(visibleSections({ projects: [], mascots: [], career: [] })).toEqual({
    projects: false,
    mascots: false,
    career: false,
    contact: true,
  });
});

it.each(['de', 'en'] as const)(
  'builds the paired %s URLs and renders the selected homepage on the server',
  async (language) => {
    routeLang.mockResolvedValue(language);
    const routes = generateStaticParams({ params: { lang: language } });
    expect(routes.map(({ slug }) => `/${language}/${slug}`)).toEqual([
      paths[language].imprint,
      paths[language].privacy,
    ]);
    const root = await RootLayout({
      params: Promise.resolve({ lang: language }),
      children: await Page(),
    });
    const stream = await renderToReadableStream(root);
    const html = await new Response(stream).text();
    const dictionary = await getDictionary(language);
    expect(html).toContain(`<html lang="${language}"`);
    expect(html).not.toContain('data-hydrated=');
    expect(html).toContain(dictionary.intro.text);
    expect(html).toContain(`href="${paths[language].home}#werdegang"`);
    expect(html).toContain(`href="${paths[language].privacy}"`);
    expect(html).toContain(
      language === 'de' ? 'Unterstützung in der Familie' : 'Helping my family'
    );
    expect(html).toContain(
      language === 'de' ? 'Codebeispiele' : 'code snippets that got me unstuck'
    );
    expect(html).not.toContain('Abendrunde');
    expect(html).toContain('src="/images/display/orbit.webp"');
    expect(html).not.toContain('src="/images/mascots/dashboard.webp"');
    expect(html).toContain('src="/images/mascots/buddy.webp"');
    if (language === 'en') {
      const german = await getDictionary('de');
      expect(html).toContain(`data-measure="${german.intro.text}"`);
      expect(html).not.toContain(`>${german.intro.text}<`);
    }
  }
);

it('keeps a replacement illustration for Orbit at its published URL', async () => {
  const language = 'de';
  const dictionary = await getDictionary(language);
  const content = await getWebsiteContent(language);
  const image = '/images/mascots/vaulty.webp';
  const orbit = content.mascots.find((item) => item.name === 'Orbit');
  if (!orbit) throw new Error('Missing Orbit fixture');
  const stream = await renderToReadableStream(
    <SiteDocument language={language}>
      <HomePage
        language={language}
        dictionary={dictionary}
        content={{ ...content, mascots: [{ ...orbit, image }] }}
      />
    </SiteDocument>
  );
  const html = await new Response(stream).text();
  expect(html).toContain(`src="${image}"`);
  expect(html).not.toContain('/images/display/orbit.webp');
});

it('uses published home texts in HTML and escapes them in the Markdown feed', async () => {
  const language = 'de';
  const dictionary = await getDictionary(language);
  const texts = {
    greeting: 'Moin!',
    hero: 'Entwicklung <Köln> #1',
    city: 'Bern',
    country: 'Schweiz',
    family: 'Meine *Helfer*',
  };
  const content = { ...(await getWebsiteContent(language)), texts };
  const stream = await renderToReadableStream(
    <SiteDocument language={language}>
      <HomePage language={language} dictionary={dictionary} content={content} />
    </SiteDocument>
  );
  const html = await new Response(stream).text();
  expect(html).toContain(texts.greeting);
  expect(html).toContain('Entwicklung &lt;Köln&gt; #1');
  expect(html).toContain(texts.family);
  expect(html).toContain('Bern');
  expect(html).toContain('Schweiz');
  expect(html).not.toContain(dictionary.intro.text);
  const md = profileMarkdown(language, dictionary, content);
  expect(md).toContain('Entwicklung \\<Köln\\> \\#1');
  expect(md).toContain('Bern, Schweiz');
  expect(md).toContain('Meine \\*Helfer\\*');
});
it('exposes the empty preview only in development', () => {
  try {
    for (const mode of ['production', 'development'] as const) {
      vi.stubEnv('NODE_ENV', mode);
      expect(
        proxy(new NextRequest('https://mrbubbles-src.dev/de/empty-preview'))
          .status
      ).toBe(mode === 'development' ? 200 : 404);
    }
  } finally {
    vi.unstubAllEnvs();
  }
});

it('renders a complete intro and contact section even before the first publication', async () => {
  const dictionary = await getDictionary('de');
  const stream = await renderToReadableStream(
    <SiteDocument language="de">
      <HomePage
        language="de"
        dictionary={dictionary}
        content={{ projects: [], mascots: [], career: [] }}
      />
    </SiteDocument>
  );
  const html = await new Response(stream).text();
  for (const id of ['projekte', 'bubbles-verse', 'werdegang']) {
    expect(html).not.toContain(`id="${id}"`);
    expect(html).not.toContain(`#${id}"`);
  }
  expect(html).toContain(dictionary.intro.text);
  expect(html).toContain('id="kontakt"');
  expect(html).toContain('href="/de#kontakt"');
});
