import { cacheLife, revalidateTag } from 'next/cache';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/projects/revalidate/route';
import { projectsFor } from '@/data/projects';
import { publishedProjects } from '@/data/published-projects';
import { getWebsiteContent, visibleSections } from '@/data/website-content';

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
}));

const key = 'a'.repeat(48);
const fetcher = vi.fn();
const [sample] = projectsFor('en');
const item = { ...sample, alt: '' };
const data = { stage: 'development', language: 'en', projects: [item] };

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
      { ...data, stage: 'production' },
      { ...data, projects: [{ ...item, draft: {} }] },
      {
        ...data,
        projects: [{ ...item, image: 'https://example.test/other.jpg' }],
      },
    ]) {
      fetcher.mockResolvedValueOnce(Response.json(bad));
      await expect(publishedProjects('en')).rejects.toThrow();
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
