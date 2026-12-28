import { MdxRenderer } from '@bubbles/markdown-renderer/preview';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';

import { convertMarkdownToEditorJs } from '../../src/lib/convert-markdown-to-editor-js';
import { serializeToMdx } from '../../src/lib/serialize-to-mdx';

const source =
  '[Parent](../other) [Next](./next?x=3#title) [Root](/vault/basics/example) [Section](#here) [External](https://example.test/)';
const origin = 'https://vault.example';
it.each(['de', 'en'] as const)(
  'keeps article links through import, serialization and %s preview',
  (language) => {
    const { data } = convertMarkdownToEditorJs(source);
    const content = serializeToMdx(data);
    const path = '/' + language + '/vault/ui/react/intro';
    const { container } = render(
      <LanguageProvider language={language}>
        <MdxRenderer content={content} articlePreview={{ origin, path }} />
      </LanguageProvider>
    );
    expect(
      [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    ).toEqual([
      origin + '/' + language + '/vault/ui/other',
      origin + '/' + language + '/vault/ui/react/next?x=3#title',
      origin + '/' + language + '/vault/basics/example',
      '#here',
      'https://example.test/',
    ]);
  }
);

it('explains unresolved paths while root and fragment links still work', () => {
  const { container } = render(
    <MdxRenderer content={source} articlePreview={{ origin }} />
  );
  expect(container).toHaveTextContent(
    'Link erst mit Vault-Adresse und Artikelpfad verfügbar'
  );
  expect(container.querySelector('a[href="../other"]')).toBeNull();
  expect(container.querySelector('a[href="#here"]')).toBeTruthy();
  expect(
    container.querySelector(
      'a[href="https://vault.example/de/vault/basics/example"]'
    )
  ).toBeTruthy();
});
