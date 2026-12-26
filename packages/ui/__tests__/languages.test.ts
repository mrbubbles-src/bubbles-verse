// @vitest-environment node

import { NextRequest } from 'next/server';

import { describe, expect, it } from 'vitest';

import { redirectToLanguage } from '../src/lib/language-routing';
import { createCopy, localPath, withoutLanguage } from '../src/lib/languages';

describe('app languages', () => {
  it('only replaces exact locale segments, including at the root', () => {
    expect(localPath('de', '/en')).toBe('/de');
    expect(localPath('en', '/de/entries/de/13')).toBe('/en/entries/de/13');
    expect(withoutLanguage('/english')).toBe('/english');
    expect(localPath('de', '/designer')).toBe('/de/designer');
  });
  it.each([
    ['de-DE', 'de'],
    ['de;q=0.1, en-US;q=0.9', 'en'],
    ['es', 'de'],
  ])('negotiates and preserves the query for %s', (header, lang) => {
    const response = redirectToLanguage(
      new NextRequest('https://app.test/log?week=1', {
        headers: { 'accept-language': header },
      })
    );
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'https://app.test/' + lang + '/log?week=1'
    );
    expect(response.headers.get('vary')).toBe('Accept-Language');
    expect(response.headers.get('cache-control')).toContain('no-store');
  });
  it('interpolates once without interpreting values as markup or placeholders', () => {
    const copy = createCopy('en', { '{0} or {1}': '{1} oder {0}' });
    expect(copy.de.t('{0} or {1}', 'A{1}', 0)).toEqual('0 oder A{1}');
    expect(copy.en.t('{0} or {1}', 0, 2)).toEqual('0 or 2');
    expect(copy.de.label('toString')).toBe('toString');
  });
});
