// @vitest-environment node

import { NextRequest } from 'next/server';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { GET as llms } from '@/app/llms.txt/route';
import { GET as markdown } from '@/app/markdown/[lang]/route';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import {
  indexingEnabled,
  profileJsonLd,
  profileMetadata,
} from '@/data/discovery';
import { languages, paths } from '@/data/languages';
import { profileMarkdown } from '@/data/markdown';
import { profile, siteUrl } from '@/data/profile';
import { groupProjects, projectDescription, projectUrl } from '@/data/projects';
import { getWebsiteContent } from '@/data/website-content';
import { getDictionary } from '@/i18n/dictionaries';
import { proxy } from '@/proxy';
import vercel from '@/vercel.json';

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock(import('next/server'), async (original) => ({
  ...(await original()),
  connection: async () => {},
}));

afterEach(() => vi.unstubAllEnvs());

/** Construct a local request with an unrelated origin to catch host reflection. */
function request(
  path: string,
  headers: Record<string, string> = {},
  method = 'GET'
) {
  return new NextRequest('https://preview.example' + path, { headers, method });
}

describe('document negotiation', () => {
  it('appends Accept to Vary only on GET and HEAD of the two profile URLs', () => {
    const rule = vercel.routes.find((route) =>
      route.transforms?.some((change) => change.target.key === 'Vary')
    );
    expect(rule).toMatchObject({
      methods: ['GET', 'HEAD'],
      continue: true,
      transforms: [
        {
          type: 'response.headers',
          op: 'append',
          target: { key: 'Vary' },
          args: 'Accept',
        },
      ],
    });
    const matches = new RegExp(rule!.src);
    for (const lang of languages) expect(paths[lang].home).toMatch(matches);
    for (const path of [
      '/',
      '/fr',
      '/de.md',
      '/en.md',
      '/en/privacy',
      '/_next/de',
    ])
      expect(path).not.toMatch(matches);
  });

  it.each([
    ['text/markdown', '/markdown/de'],
    ['text/markdown; charset=UTF-8', '/markdown/de'],
    ['text/markdown, text/html', '/markdown/de'],
    ['text/html;q=0.3, text/markdown;q=0.9', '/markdown/de'],
    ['text/markdown;q=0, */*', null],
    ['text/html, text/markdown', null],
    ['text/*', null],
    ['*/*', null],
  ])(
    'selects the preferred representation for %s on GET and HEAD',
    (accept, path) => {
      for (const method of ['GET', 'HEAD']) {
        const result = proxy(
          request(
            '/de?ref=discarded',
            { accept, 'accept-language': 'en' },
            method
          )
        );
        expect(result.status).toBe(200);
        expect(result.headers.get('x-middleware-rewrite')).toBe(
          path && 'https://preview.example' + path
        );
        expect(result.headers.get('vary')).toContain('Accept');
      }
    }
  );

  it.each([
    ['/', 'en-GB', 'en'],
    ['/', 'de-CH', 'de'],
    ['/index.md', 'en', 'de'],
    ['/en.md', 'de', 'en'],
    ['/de.md', 'en', 'de'],
  ])(
    'resolves %s for %s without propagating query data',
    (path, header, lang) => {
      const response = proxy(
        request(path + '?token=excluded', {
          accept: 'text/markdown',
          'accept-language': header,
        })
      );
      expect(response.headers.get('x-middleware-rewrite')).toBe(
        'https://preview.example/markdown/' + lang
      );
    }
  );

  it.each([
    ['/de', { accept: 'text/markdown', rsc: '1' }, 'GET'],
    ['/de', { accept: 'text/x-component' }, 'GET'],
    ['/de', { accept: 'text/markdown', 'next-router-prefetch': '1' }, 'GET'],
    [
      '/de',
      { accept: 'text/markdown', 'next-router-segment-prefetch': '1' },
      'GET',
    ],
    ['/en', { accept: 'text/markdown', 'next-action': 'example' }, 'POST'],
    ['/en?_rsc=1', { accept: 'text/markdown' }, 'GET'],
    ['/en/privacy', { accept: 'text/markdown' }, 'GET'],
  ] as const)(
    'leaves framework requests and legal HTML alone at %s',
    (path, headers, method) => {
      const response = proxy(request(path, headers, method));
      expect(response.headers.has('x-middleware-rewrite')).toBe(false);
      expect(response.headers.has('x-middleware-next')).toBe(true);
    }
  );

  it('distinguishes unsupported representations from missing pages', async () => {
    const unsupported = proxy(request('/en', { accept: 'application/json' }));
    expect(unsupported.status).toBe(406);
    expect(unsupported.headers.get('cache-control')).toContain('no-store');
    for (const path of [
      '/en/missing',
      '/de/legal-notice.md',
      '/no/such/page',
      '/fr.md',
    ]) {
      const response = proxy(
        request(path + '?id=sensitive', { accept: 'text/markdown' })
      );
      expect(response.status).toBe(404);
      expect(response.headers.get('content-type')).toContain('text/markdown');
      expect(response.headers.get('x-robots-tag')).toBe('noindex');
      const body = await response.text();
      expect(body).toContain(siteUrl('/llms.txt'));
      expect(body).not.toMatch(/sensitive|preview\.example/);
    }
    const blocked = await markdown(request('/markdown/fr'), {
      params: Promise.resolve({ lang: 'fr' }),
    });
    expect(blocked.status).toBe(404);
  });
});

describe('published profile', () => {
  it.each(languages)(
    'shares the %s editorial source without preview samples or private legal details',
    async (lang) => {
      vi.stubEnv('NODE_ENV', 'development');
      const copy = await getDictionary(lang);
      const content = await getWebsiteContent(lang);
      const sample = await getWebsiteContent(lang, true);
      expect(sample.projects.length).toBeGreaterThan(content.projects.length);
      const response = await markdown(request('/markdown/' + lang), {
        params: Promise.resolve({ lang }),
      });
      expect(response.headers.get('content-language')).toBe(lang);
      expect(response.headers.get('cache-control')).toContain('private');
      expect(response.headers.get('cdn-cache-control')).toBe('no-store');
      expect(response.headers.get('vary')?.split(', ')).toEqual(
        expect.arrayContaining(['Accept', 'Accept-Language'])
      );
      expect(response.headers.get('link')).toContain(
        '<' + siteUrl(paths[lang].home) + '>; rel="canonical"'
      );
      const body = await response.text();
      expect(body).toContain(copy.intro.text);
      expect(body).toContain(copy.mascots.intro);
      expect(body).toContain('#orbit)');
      expect(body).not.toContain('#dashboard)');
      const { featured } = groupProjects(content.projects);
      for (const entry of content.projects) {
        expect(body).toContain('### ' + entry.title);
        expect(body).toContain(
          projectDescription(
            entry,
            featured.includes(entry)
              ? 'featuredDescription'
              : 'shortDescription',
            content.mascots
          ).text
        );
        if (entry.live) expect(body).toContain(entry.live);
        if (entry.github) expect(body).toContain(entry.github);
      }
      for (const entry of content.mascots) expect(body).toContain(entry.story);
      for (const entry of content.career) {
        if ('positions' in entry) {
          expect(body).toContain(entry.companyName);
          for (const position of entry.positions)
            if (position.description)
              expect(body).toContain(position.description);
        } else expect(body).toContain(entry.description);
      }
      expect(body).toContain(profile.email);
      expect(body).toContain(siteUrl(paths[lang].privacy));
      expect(body).not.toMatch(
        /\{mascot\}|Rheinblick|Abendrunde|tel:|preview\.example|\+49/
      );
    }
  );

  it('only publishes safe links and escapes markup in future editorial content', async () => {
    const copy = await getDictionary('en');
    for (const url of [
      'javascript:alert(1)',
      '//elsewhere.example',
      'https://user:pass@example.org',
      'http://example.org',
      'https://[',
    ]) {
      expect(projectUrl(url)).toBeUndefined();
    }
    const body = profileMarkdown('en', copy, {
      projects: [
        {
          id: 'one',
          title: 'Title\n## other',
          featuredDescription: 'Long',
          shortDescription: '<script>[link](bad)',
          live: 'javascript:alert(1)',
          github: '/code(test)',
        },
      ],
      mascots: [],
      career: [],
    });
    expect(body).not.toMatch(
      /javascript:|<script>|\n## other|\[link\]|## My story|## The Bubbles-Verse/
    );
    expect(body).toContain('https://mrbubbles-src.dev/code%28test%29');
    expect(body).toContain('## Get in touch.');
  });

  it('makes each profile and source discoverable without a second copy of the contact address', async () => {
    const response = await llms();
    const text = await response.text();
    expect(response.headers.get('content-type')).toMatch(/^text\/plain/);
    expect(text).toContain('## When to use');
    for (const language of languages) {
      const copy = await getDictionary(language);
      const metadata = profileMetadata(language, copy);
      const home = paths[language].home;
      expect(text).toContain(siteUrl(home) + '.md');
      expect(text).toContain(siteUrl(home) + '#about');
      expect(text).toContain(siteUrl(home) + '#kontakt');
      expect(text).toContain(copy.description);
      expect(metadata.alternates?.types).toEqual({
        'text/markdown': home + '.md',
      });
      expect(metadata.openGraph?.url).toBe(siteUrl(home));
      const images = [
        {
          url: siteUrl(`/api/og/${language}`),
          width: 1200,
          height: 630,
          type: 'image/png',
        },
      ];
      expect(metadata.openGraph).toMatchObject({ images });
      expect(metadata.twitter).toMatchObject({
        card: 'summary_large_image',
        images,
      });
      expect(metadata.other).toEqual({ 'is-agentic-site-type': 'content' });
      const hostile = copy.description + '</script><img src=x>&';
      const serialized = profileJsonLd(language, hostile);
      expect(serialized).not.toMatch(/[<>&]/);
      expect(JSON.parse(serialized)).toMatchObject({
        '@type': 'ProfilePage',
        description: hostile,
        sameAs: siteUrl(language === 'de' ? '/en' : '/de'),
        significantLink: [
          siteUrl(home) + '#about',
          siteUrl(home) + '#kontakt',
          siteUrl(paths[language].privacy),
        ],
        url: siteUrl(home),
        inLanguage: language,
        mainEntity: {
          '@type': 'Person',
          name: profile.name,
          alternateName: profile.alias,
          sameAs: [profile.github, profile.linkedin],
        },
      });
      expect(serialized + text).not.toMatch(/streetAddress|telephone|\+49/);
    }
  });
});

it('only describes one unambiguous current role from the published snapshot', () => {
  const role = {
    id: 'role',
    title: 'Teacher </script>',
    employmentPeriod: { start: '2024' },
  };
  const entry = {
    id: 'org',
    companyName: 'Sample <Company>',
    isCurrentEmployer: true,
    periodLabel: '2024',
    positions: [role],
  };
  const serialized = profileJsonLd('en', 'Profile', [entry]);
  expect(serialized).not.toMatch(/[<>&]/);
  expect(JSON.parse(serialized).mainEntity).toMatchObject({
    jobTitle: role.title,
    worksFor: { '@type': 'Organization', name: entry.companyName },
  });
  const ended = { ...role, employmentPeriod: { end: '2025' } };
  for (const published of [
    [],
    [{ ...entry, isCurrentEmployer: false }],
    [{ ...entry, positions: [ended] }],
    [{ ...entry, positions: [role, { ...role, id: 'also-active' }] }],
  ]) {
    expect(profileJsonLd('en', 'Profile', published)).not.toMatch(
      /worksFor|jobTitle|Sample/
    );
  }
});

describe('publication policy', () => {
  it.each([
    ['development', 'true', undefined, undefined, false],
    ['production', undefined, undefined, undefined, false],
    ['production', 'true', 'preview', undefined, false],
    ['production', 'true', undefined, 'deploy-preview', false],
    ['production', 'false', 'production', undefined, false],
    ['production', 'true', undefined, undefined, true],
    ['production', 'true', 'production', undefined, true],
    ['production', 'true', undefined, 'production', true],
  ] as const)(
    'checks the release settings %s / %s / %s / %s',
    async (node, enabled, vercel, context, publicSite) => {
      vi.stubEnv('NODE_ENV', node);
      vi.stubEnv('WEBSITE_INDEXING_ENABLED', enabled);
      vi.stubEnv('VERCEL_ENV', vercel);
      vi.stubEnv('CONTEXT', context);
      expect(indexingEnabled()).toBe(publicSite);
      expect(robots().rules).toEqual(
        publicSite
          ? { userAgent: '*', allow: '/' }
          : { userAgent: '*', disallow: '/' }
      );
      expect(robots().sitemap).toBe(
        publicSite ? siteUrl('/sitemap.xml') : undefined
      );
      expect(sitemap().map((entry) => entry.url)).toEqual(
        publicSite ? [siteUrl('/de'), siteUrl('/en')] : []
      );
      const metadata = profileMetadata('de', await getDictionary('de'));
      expect(metadata.robots).toMatchObject({ index: publicSite });
    }
  );
});
