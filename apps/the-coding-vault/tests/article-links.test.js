import { createElement } from 'react';

import { MdxRenderer } from '@bubbles/markdown-renderer';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { expect, mock, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

mock.module('server-only', () => ({}));
mock.module('next/root-params', () => ({ lang: async () => 'de' }));
const { components } = await import('../mdx-components');

for (const language of ['de', 'en']) {
  test(`public ${language} articles keep relative, localized, fragment and external links`, () => {
    const content = [
      '[Parent](../other)',
      '[Next](./next?x=3#title)',
      '[Root](/vault/basics/example)',
      '[Section](#here)',
      '[External](https://example.test/)',
      '[Invalid](//other.test)',
    ].join(' ');
    const html = renderToStaticMarkup(
      createElement(
        LanguageProvider,
        { language },
        createElement(MdxRenderer, { content, components })
      )
    );
    expect(
      [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((match) => match[1])
    ).toEqual([
      '../other',
      './next?x=3#title',
      '/' + language + '/vault/basics/example',
      '#here',
      'https://example.test/',
    ]);
  });
}
