// @vitest-environment node

import { cacheLife, revalidateTag } from 'next/cache';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/projects/revalidate/route';
import { careerFor } from '@/data/career';
import { mascotsFor } from '@/data/mascots';
import { projectsFor } from '@/data/projects';
import { publishedContent } from '@/data/published-content';
import {
  getMarkdownContent,
  getWebsiteContent,
  visibleSections,
} from '@/data/website-content';

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
}));

const key = 'a'.repeat(48);
const fetcher = vi.fn();
const [sample] = projectsFor('en');
const item = { ...sample, alt: '' };
const data = {
  stage: 'development',
  language: 'en',
  projects: [item],
  career: careerFor('en'),
  mascots: mascotsFor('en'),
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('fetch', fetcher);
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('WEBSITE_PROJECTS_ENABLED', '1');
  vi.stubEnv('DASHBOARD_ORIGIN', 'http://dashboard.mrbubbles.test:3004');
  vi.stubEnv('WEBSITE_SYNC_SECRET', key);
  vi.stubEnv('VERCEL', '');
  vi.stubEnv('VERCEL_ENV', '');
  vi.stubEnv('VERCEL_URL', '');
  vi.stubEnv('VERCEL_TARGET_ENV', '');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('editorial project source', () => {
  it('uses the bundled entries only before activation and never adds samples to a managed feed', async () => {
    vi.stubEnv('WEBSITE_PROJECTS_ENABLED', '');
    expect((await getWebsiteContent('de')).projects).toEqual(projectsFor('de'));
    expect(fetcher).not.toHaveBeenCalled();
    vi.stubEnv('WEBSITE_PROJECTS_ENABLED', '1');
    fetcher.mockResolvedValueOnce(Response.json(data));
    const page = await getWebsiteContent('en', true);
    expect(page.projects).toEqual([item]);
    expect(fetcher).toHaveBeenCalledWith(
      'http://dashboard.mrbubbles.test:3004/api/website/projects?lang=en',
      expect.objectContaining({ cache: 'no-store', redirect: 'error' })
    );
  });
  it('keeps deliberate empty publications empty and preserves the other sections', async () => {
    fetcher.mockResolvedValueOnce(Response.json({ ...data, projects: [] }));
    const page = await getWebsiteContent('en', true);
    expect(visibleSections(page)).toEqual({
      projects: false,
      mascots: true,
      career: true,
      contact: true,
    });
  });
  it('uses the supplied stories, keeps withdrawals empty and never serves samples in production', async () => {
    const mascots = [
      { ...mascotsFor('en')[0], id: 'mascot-storm', name: 'Storm' },
    ];
    fetcher.mockResolvedValueOnce(
      Response.json({ ...data, career: [], projects: [], mascots })
    );
    expect(await getWebsiteContent('en')).toEqual({
      career: [],
      projects: [],
      mascots,
    });
    vi.stubEnv('WEBSITE_PROJECTS_ENABLED', '');
    vi.stubEnv('NODE_ENV', 'production');
    expect(await getWebsiteContent('en')).toEqual({
      career: [],
      projects: [],
      mascots: [],
    });
  });
  it('can prerender navigation without an editorial source and never requests a feed', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('WEBSITE_PROJECTS_ENABLED', '');
    expect(await getWebsiteContent('de')).toEqual({
      projects: [],
      mascots: [],
      career: [],
    });
    expect(fetcher).not.toHaveBeenCalled();
    expect(cacheLife).toHaveBeenCalledWith({
      stale: 60,
      revalidate: 300,
      expire: 3600,
    });
  });
  it.each(['VERCEL', 'VERCEL_ENV', 'VERCEL_TARGET_ENV', 'VERCEL_URL'])(
    'does not serve local examples when only %s identifies a hosting target',
    async (flag) => {
      vi.stubEnv('WEBSITE_PROJECTS_ENABLED', '');
      vi.stubEnv(flag, 'preview');
      expect(await getWebsiteContent('de', true)).toEqual({
        projects: [],
        mascots: [],
        career: [],
      });
      expect(fetcher).not.toHaveBeenCalled();
    }
  );
  it('expires Markdown at the next refresh or outage retry without a stale window', async () => {
    fetcher.mockResolvedValueOnce(Response.json({ ...data, projects: [] }));
    expect((await getMarkdownContent('en')).projects).toEqual([]);
    expect(cacheLife).toHaveBeenLastCalledWith({ stale: 60, expire: 300 });
    fetcher.mockRejectedValueOnce(new Error('offline'));
    expect((await getMarkdownContent('en')).projects).toEqual([]);
    expect(cacheLife).toHaveBeenLastCalledWith({ stale: 0, expire: 10 });
  });
  it('never restores withdrawn projects on errors or misconfigured previews', async () => {
    fetcher.mockRejectedValueOnce(new Error('offline'));
    expect((await getWebsiteContent('de')).projects).toEqual([]);
    expect(cacheLife).toHaveBeenCalledWith({
      stale: 0,
      revalidate: 10,
      expire: 30,
    });
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect((await getWebsiteContent('en')).projects).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('rejects stale-language, other-environment, draft and untrusted image data', async () => {
    for (const bad of [
      { ...data, language: 'de' },
      {
        ...data,
        mascots: [
          { ...data.mascots[0], image: 'https://bad.example/file.png' },
        ],
      },
      { ...data, career: [{ ...data.career[0], draft: {} }] },
      { ...data, projects: [{ ...item, mascotId: 'missing' }] },
      { ...data, draft: 'hidden' },
      { ...data, stage: 'production' },
      { ...data, projects: [{ ...item, draft: {} }] },
      {
        ...data,
        projects: [{ ...item, image: 'https://example.test/other.jpg' }],
      },
    ]) {
      fetcher.mockResolvedValueOnce(Response.json(bad));
      await expect(publishedContent('en')).rejects.toThrow();
    }
  });
  it('accepts only authenticated invalidation for its own environment and a fixed tag', async () => {
    const request = (stage: string, secret: string) =>
      new Request(
        'http://website.mrbubbles.test:3000/api/projects/revalidate?tag=other',
        {
          method: 'POST',
          headers: {
            authorization: 'Bearer ' + secret,
            'x-website-stage': stage,
          },
        }
      );
    expect((await POST(request('development', 'invalid'))).status).toBe(403);
    expect((await POST(request('production', key))).status).toBe(403);
    expect(revalidateTag).not.toHaveBeenCalled();
    expect((await POST(request('development', key))).status).toBe(204);
    expect(revalidateTag).toHaveBeenCalledWith('website:content', {
      expire: 0,
    });
  });
});
