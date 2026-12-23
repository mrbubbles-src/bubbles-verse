import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ProjectDraft } from '../src/projects';
import {
  localizeProject,
  projectDraft,
  projectFolder,
  projectIssue,
  publicProject,
  validProjectImage,
  webDestination,
} from '../src/projects';
import { acceptsProjectSync, projectStage, syncProjects } from '../src/sync';

vi.mock('server-only', () => ({}));
const mockKey = 'a'.repeat(48);
const cloud = 'https://res.cloudinary.com/demo/image/upload/v102/';
const file = '/06add673-d7a8-4efb-8473-1892da468ce3.webp';
const asset = cloud + projectFolder('development') + file;
const demo: ProjectDraft = {
  title: 'Nachtkarte',
  order: 2,
  copy: {
    de: {
      featuredDescription: 'Mein Himmel über Köln.',
      shortDescription: 'Sterne zählen.',
    },
    en: {
      featuredDescription: 'Night sky over Cologne.',
      shortDescription: 'Count the stars.',
    },
  },
  alt: { de: 'Sternkarte', en: 'Star map' },
};

afterEach(() => vi.unstubAllGlobals());

describe('project content', () => {
  it('permits incomplete drafts without links, pins or images but requires both copies for release', () => {
    const unfinished = projectDraft.parse({
      ...demo,
      copy: { ...demo.copy, en: { ...demo.copy.en, shortDescription: '' } },
    });
    expect(projectIssue(unfinished)).toMatch(/Kurztext.*Englisch/);
    expect(projectIssue(projectDraft.parse(demo))).toBeUndefined();
    expect(
      projectIssue({
        ...demo,
        copy: {
          ...demo.copy,
          de: { ...demo.copy.de, featuredDescription: 'a'.repeat(112) },
        },
      })
    ).toMatch(/Deutsch/);
    expect(
      projectIssue({ ...demo, image: asset, alt: { de: 'Sterne', en: '  ' } })
    ).toMatch(/Alternativtext.*Englisch/);
  });
  it('resolves mascot references within both layout budgets and limits pin slots', () => {
    const withMention = {
      ...demo,
      copy: {
        ...demo.copy,
        de: { ...demo.copy.de, shortDescription: 'Mit {mascot}.' },
      },
    };
    expect(projectIssue(withMention)).toMatch(/Maskottchen/);
    const family = [{ id: 'buddy', name: 'Buddy' }];
    expect(projectIssue({ ...withMention, mascotId: 'buddy' })).toMatch(
      /Maskottchen/
    );
    expect(
      projectIssue({ ...withMention, mascotId: 'buddy' }, family)
    ).toBeUndefined();
    expect(
      projectIssue(
        { ...withMention, mascotId: 'buddy', title: 'z'.repeat(47) },
        family
      )
    ).toMatch(/Deutsch/);
    for (const pin of [0, 5, 1.5, '1'])
      expect(projectDraft.safeParse({ ...demo, pin }).success).toBe(false);
    for (const pin of [1, 2, 3, 4])
      expect(projectDraft.safeParse({ ...demo, pin }).success).toBe(true);
  });
  it('never sends the other language, editing metadata or notes', () => {
    expect(projectDraft.safeParse({ ...demo, notes: 'private' }).success).toBe(
      false
    );
    const record = JSON.parse(
      JSON.stringify(localizeProject('sky', demo, 'en'))
    );
    expect(record).toEqual({
      id: 'sky',
      title: 'Nachtkarte',
      ...demo.copy.en,
      alt: 'Star map',
    });
    expect(publicProject.safeParse({ ...record, draft: demo }).success).toBe(
      false
    );
  });
  it('allows only local built-in images or matching normalized Cloudinary assets', () => {
    expect(validProjectImage('/images/teacherbuddy.webp', 'production')).toBe(
      true
    );
    expect(validProjectImage(asset, 'development', 'demo')).toBe(true);
    expect(validProjectImage(asset, 'development', 'other')).toBe(false);
    expect(validProjectImage(asset, 'production', 'demo')).toBe(false);
    for (const image of [
      asset + '?foo',
      asset + '/x',
      asset.replace('.webp', '.svg'),
      '/images/foo.png',
      '/images/../teacherbuddy.webp',
      asset.replace('/development/', '/production/../development/'),
    ])
      expect(validProjectImage(image, 'development', 'demo')).toBe(false);
  });
  it('requires HTTPS and verifies GitHub repository destinations separately', () => {
    expect(webDestination('https://example.test/')).toBe(true);
    expect(
      webDestination('https://github.com/me/repo/tree/main/app', true)
    ).toBe(true);
    for (const url of [
      'http://github.com/me/test',
      'https://github.com/name',
      'https://github.com.example/me/app',
      'https://me:password@github.com/me/app',
      'javascript:alert(1)',
    ])
      expect(webDestination(url, true)).toBe(false);
  });
});

describe('private Website sync', () => {
  it('requires explicit enablement, local development or genuine Vercel production settings', () => {
    const dev = { NODE_ENV: 'development', WEBSITE_PROJECTS_ENABLED: '1' };
    const prod = {
      NODE_ENV: 'production',
      WEBSITE_PROJECTS_ENABLED: '1',
      VERCEL: '1',
      VERCEL_ENV: 'production',
    };
    expect(projectStage(dev)).toBe('development');
    expect(projectStage(prod)).toBe('production');
    for (const env of [
      { ...dev, WEBSITE_PROJECTS_ENABLED: '' },
      { ...dev, VERCEL_URL: 'preview' },
      { ...prod, VERCEL_ENV: 'preview' },
      { ...prod, VERCEL_TARGET_ENV: 'staging' },
      { ...prod, VERCEL: '' },
      { NODE_ENV: 'production', WEBSITE_PROJECTS_ENABLED: '1' },
    ])
      expect(projectStage(env)).toBeNull();
  });
  it('authenticates the secret and stage together', () => {
    const request = new Request('https://example.test', {
      headers: {
        authorization: 'Bearer ' + mockKey,
        'x-website-stage': 'development',
      },
    });
    expect(acceptsProjectSync(request, 'development', mockKey)).toBe(true);
    expect(acceptsProjectSync(request, 'production', mockKey)).toBe(false);
    for (const key of [undefined, 'short', 'b'.repeat(48)])
      expect(acceptsProjectSync(request, 'development', key)).toBe(false);
  });
  it('does not send credentials to ambiguous endpoints or follow redirects', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetcher);
    for (const peer of [
      'https://example.test',
      'http://website.mrbubbles.test:3000',
      'http://dashboard.mrbubbles.test:3004/user',
    ])
      await expect(
        syncProjects('development', peer, mockKey, 'de')
      ).rejects.toThrow();
    await expect(
      syncProjects('production', 'http://dashboard.test', mockKey, 'en')
    ).rejects.toThrow();
    await expect(
      syncProjects('production', 'https://dashboard.test', 'no', 'en')
    ).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
    await syncProjects(
      'development',
      'http://dashboard.mrbubbles.test:3004',
      mockKey,
      'en'
    );
    expect(fetcher).toHaveBeenCalledWith(
      'http://dashboard.mrbubbles.test:3004/api/website/projects?lang=en',
      expect.objectContaining({
        cache: 'no-store',
        method: 'GET',
        redirect: 'error',
      })
    );
  });
});
