import { importDocument } from '@/lib/vault/knowledge/markdown';
import { publicText } from '@/lib/vault/knowledge/publications/reader';

import { serializeToMdx } from '@bubbles/markdown-editor/serialize-to-mdx';
import { describe, expect, it } from 'vitest';

describe('public agent text', () => {
  it('reads an imported heading and a paragraph as text', () => {
    const source = '## Previous work\n\nRead "this" | once.';
    const doc = importDocument(source);
    expect(publicText(serializeToMdx(doc.editorContent))).toBe(source);
  });
  it('leaves literal expressions in code untouched', () => {
    const source = '```js\n{"hello"}\n```';
    const doc = importDocument(source);
    expect(publicText(serializeToMdx(doc.editorContent))).toContain(
      '{"hello"}'
    );
  });
  it('only decodes JSON strings inside marked rich text', () => {
    const source = '{"hello"} {danger()}';
    expect(publicText(source)).toBe(source);
    expect(
      publicText('<div data-block-id="a">\n\n' + source + '\n\n</div>')
    ).toBe(source);
    expect(
      publicText(
        '<div data-block-id="a" data-markdown-import>\n\n' +
          source +
          '\n\n</div>'
      )
    ).toBe('hello {danger()}');
  });
});
