import { describe, expect, it } from 'vitest';

import {
  localizedPageParams,
  localizedPages,
  pageParams,
  selectLocalizedPage,
  selectPage,
  socialMetadata,
} from '../src/metadata';
import { excerpt, headline, localCopy } from '../src/typography';

const pages = {
  '': { title: 'App', description: 'Home' },
  about: {
    title: 'About',
    description: 'What you can do.',
    caption: 'App intro',
  },
};

describe('link cards', () => {
  it('keeps old image URLs working and serves only localized public pages', () => {
    const catalog = localizedPages(pages, (value) => 'DE ' + value);
    expect(localizedPageParams(pages)).toHaveLength(6);
    expect(selectLocalizedPage(catalog, ['en', 'about'])).toEqual(pages.about);
    expect(selectLocalizedPage(catalog, ['about'])).toEqual(pages.about);
    expect(selectLocalizedPage(catalog, ['de', 'about'])).toEqual({
      title: 'DE About',
      description: 'DE What you can do.',
      caption: 'DE App intro',
    });
    expect(selectLocalizedPage(catalog, ['de', 'anything'])).toBeNull();
    expect(selectLocalizedPage(catalog, ['de', 'en', 'about'])).toBeNull();
  });
  it('only serves registered top-level pages, including the root', () => {
    expect(pageParams(pages)).toEqual([{ page: [] }, { page: ['about'] }]);
    expect(selectPage(pages)).toBe(pages['']);
    expect(selectPage(pages, [])).toBe(pages['']);
    expect(selectPage(pages, ['about'])).toBe(pages.about);
    for (const bad of [
      ['constructor'],
      ['__proto__'],
      ['missing'],
      ['about', 'hidden'],
    ]) {
      expect(selectPage(pages, bad)).toBeNull();
    }
  });

  it('keeps canonical pages, localized metadata and large images paired', () => {
    const root = socialMetadata({ name: 'App', copy: pages[''] });
    expect(root.openGraph).toMatchObject({
      title: 'App',
      url: '/',
      images: [{ url: '/api/og' }],
    });
    const card = socialMetadata({
      name: 'App',
      copy: pages.about,
      path: '/about',
    });
    const images = [
      {
        url: '/api/og/about',
        width: 1200,
        height: 630,
        alt: 'About · App',
        type: 'image/png',
      },
    ];
    expect(card.openGraph).toMatchObject({
      url: '/about',
      locale: 'en_GB',
      images,
    });
    expect(card.twitter).toMatchObject({ card: 'summary_large_image', images });
    expect(card).not.toHaveProperty('caption');
    expect(
      socialMetadata({
        name: 'App',
        copy: pages.about,
        path: '/vault/a/b',
        language: 'de',
        article: true,
      }).openGraph
    ).toMatchObject({
      locale: 'de_DE',
      type: 'article',
      images: [{ url: '/api/og/vault/a/b' }],
    });
  });
});

describe('type in share images', () => {
  it('preserves umlauts and punctuation while omitting unbundled emoji and control characters', () => {
    expect(localCopy('  Ko\u0308ln\n– süß! 🐉 ')).toBe('Köln – süß!');
    expect(headline('🐉', 'The Coding Vault').lines.join(' ')).toBe(
      'The Coding Vault'
    );
  });

  it('balances short captions and keeps all text when it fits', () => {
    const text = 'Hier laufen die Fäden meiner Apps zusammen.';
    const lines = excerpt(text);
    expect(lines).toHaveLength(2);
    expect(lines.join(' ')).toEqual(text);
    expect(lines.every((line) => line.split(' ').length > 1)).toBe(true);
    expect(headline('Quiz Builder', 'TeacherBuddy').lines).toEqual([
      'Quiz Builder',
    ]);
  });

  it('bounds extra-long titles and descriptions', () => {
    const title = headline('W'.repeat(160), 'Vault');
    expect(title.lines).toHaveLength(3);
    expect(title.lines.at(-1)).toMatch(/…$/);
    expect(title.lines.every((line) => line.length <= 12)).toBe(true);
    const description = excerpt('Sehr lang. '.repeat(60));
    expect(description).toHaveLength(2);
    expect(description.at(-1)).toMatch(/…$/);
  });
});
