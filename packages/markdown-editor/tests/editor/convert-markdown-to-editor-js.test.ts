import { renderStoredMarkdown } from '@bubbles/markdown-renderer/preview';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { convertMarkdownToEditorJs } from '../../src/lib/convert-markdown-to-editor-js';
import { serializeToMdx } from '../../src/lib/serialize-to-mdx';
import { getHeaderLevelOneTitle } from '../../src/lib/slug-utils';

describe('convertMarkdownToEditorJs', () => {
  it('keeps literal Markdown text visible alongside formatted text and links', () => {
    const { data } = convertMarkdownToEditorJs(
      [
        '# **Größe** &amp; &lt;T&gt;',
        'Use &lt;T&gt; here. **Öl &amp; Äpfel** and `Map<K,V>`.',
        '[Größe &amp; Maß](/hilfe?a=1&amp;b=2)',
        '- [ ] Prüfe &lt;T&gt; &amp; Öl',
      ].join('\n\n')
    );
    expect(data.blocks[1]?.data.text).toContain('Use &lt;T&gt; here.');
    const { container } = render(renderStoredMarkdown(serializeToMdx(data)));

    expect(container.querySelector('p')).toHaveTextContent('Use <T> here.');
    expect(container.querySelector('p b')).toHaveTextContent('Öl & Äpfel');
    expect(container.querySelector('code')).toHaveTextContent('Map<K,V>');
    expect(container.querySelector('a')).toHaveTextContent('Größe & Maß');
    expect(container.querySelector('a')).toHaveAttribute(
      'href',
      '/hilfe?a=1&b=2'
    );
    expect(container.querySelector('li')).toHaveTextContent('Prüfe <T> & Öl');
    expect(getHeaderLevelOneTitle(data)).toBe('Größe & <T>');
  });

  it.each([
    [
      String.raw`Use \*literal\* and \_plain\_ here.`,
      'Use *literal* and _plain_ here.',
    ],
    [
      String.raw`\~\~plain\~\~ and \[label\](/docs) plus \\\*.`,
      '~~plain~~ and [label](/docs) plus \\*.',
    ],
    ['\\`example\\`', '`example`'],
    [String.raw`\# Not a heading`, '# Not a heading'],
    [String.raw`\- Not a list`, '- Not a list'],
    [String.raw`1\. Still a paragraph`, '1. Still a paragraph'],
    [String.raw`\> Not a quote`, '> Not a quote'],
    [String.raw`\---`, '---'],
    ['import this paragraph', 'import this paragraph'],
    ['export this paragraph', 'export this paragraph'],
    ['&amp;ast; is text', '&ast; is text'],
  ])(
    'keeps %j as literal paragraph text across an editor DOM save',
    (source, expected) => {
      const { data } = convertMarkdownToEditorJs(source);
      const block = data.blocks[0]!;
      expect(block.type).toBe('paragraph');
      const editable = document.createElement('div');
      editable.innerHTML = block.data.text;
      block.data.text = editable.innerHTML;
      const { container } = render(renderStoredMarkdown(serializeToMdx(data)));
      const paragraph = container.querySelector('p')!;
      expect(paragraph.textContent).toBe(expected);
      expect(paragraph.childElementCount).toBe(0);
    }
  );

  it('keeps real inline formatting, code, and link destinations alongside literal marks', () => {
    const source = [
      '# **Real** and \\*literal\\*',
      'A *real* ~~cut~~ `*a* [b](/docs) https://example.com` [\\*label\\*](/docs?a=1&b=2).',
      '- \\[literal\\](/docs)\n  - **Strong**',
      '> \\# quote content',
      '| Left | Right |\n| --- | --- |\n| a\\|b \\*literal\\* | `[c](/d)` |',
    ].join('\n\n');
    const { data } = convertMarkdownToEditorJs(source);
    const { container } = render(renderStoredMarkdown(serializeToMdx(data)));
    expect(container.querySelector('h1')?.textContent).toBe(
      'Real and *literal*'
    );
    expect(container.querySelector('h1 b')).toHaveTextContent('Real');
    expect(container.querySelector('i')).toHaveTextContent('real');
    expect(container.querySelector('s')).toHaveTextContent('cut');
    const code = container.querySelector('p code')!;
    expect(code.textContent).toBe('*a* [b](/docs) https://example.com');
    expect(code.childElementCount).toBe(0);
    expect(container.querySelectorAll('a')).toHaveLength(1);
    expect(container.querySelector('a')).toHaveAttribute(
      'href',
      '/docs?a=1&b=2'
    );
    expect(container.querySelector('a')?.textContent).toBe('*label*');
    expect(container.querySelector('ul > li')).toHaveTextContent(
      '[literal](/docs)'
    );
    expect(container.querySelector('li ul li b')).toHaveTextContent('Strong');
    expect(container.querySelector('blockquote')).toHaveTextContent(
      '# quote content'
    );
    expect(
      Array.from(container.querySelectorAll('td'), (cell) => cell.textContent)
    ).toEqual(['a|b *literal*', '[c](/d)']);
    expect(container.querySelector('td code')).toHaveTextContent('[c](/d)');
  });

  it('retains the Markdown shortcuts of existing and manually created EditorJS paragraphs', () => {
    const { container } = render(
      renderStoredMarkdown(
        serializeToMdx({
          blocks: [
            {
              type: 'paragraph',
              data: { text: '**Bold** and `inline` with https://example.com' },
            },
          ],
        })
      )
    );
    expect(container.querySelector('strong')).toHaveTextContent('Bold');
    expect(container.querySelector('code')).toHaveTextContent('inline');
    expect(container.querySelector('a')).toHaveAttribute(
      'href',
      'https://example.com'
    );
  });

  it('keeps literal fenced code, filename metadata and image captions as plain text', () => {
    const { data } = convertMarkdownToEditorJs(
      [
        '```html filename="Öl&A.html"\n<T> &amp; Öl\n```',
        '![Öl &amp; &lt;T&gt;](https://example.com/image.png)',
      ].join('\n\n')
    );
    expect(data.blocks[0]?.data).toMatchObject({
      code: '<T> &amp; Öl',
      filename: 'Öl&A.html',
    });
    expect(data.blocks[1]?.data).toMatchObject({ caption: 'Öl & <T>' });
  });
  it('converts core markdown structures into EditorJS blocks', () => {
    const result = convertMarkdownToEditorJs(
      '# Heading\n\nParagraph with **bold** text.\n\n- First\n- Second'
    );

    expect(result.stats.totalBlocks).toBe(3);
    expect(result.data.blocks.map((block) => block.type)).toEqual([
      'header',
      'paragraph',
      'list',
    ]);
    expect(result.warnings).toEqual([]);
  });

  it('reports skipped blocks at every list depth and preserves the surrounding checklist', () => {
    const { data, stats, warnings } = convertMarkdownToEditorJs(
      [
        '- [x] Install',
        '',
        '  ```sh',
        '  bun install',
        '  ```',
        '',
        '  - [ ] **Verify**',
        '',
        '    > First note',
        '',
        '    > Second note',
        '',
        '    | A | B |',
        '    | --- | --- |',
        '    | 1 | 2 |',
        '',
        '- [ ] Finish',
      ].join('\n')
    );

    expect(warnings).toEqual(
      ['code', 'blockquote', 'table'].map(
        (type) =>
          `Unsupported element type "${type}" in list items was skipped.`
      )
    );
    expect(stats.unsupportedElements).toEqual(['code', 'blockquote', 'table']);
    expect(data.blocks).toMatchObject([
      {
        type: 'list',
        tunes: { markdownImport: { literalText: true } },
        data: {
          style: 'checklist',
          items: [
            {
              content: 'Install',
              meta: { checked: true },
              items: [
                {
                  content: '<b>Verify</b>',
                  meta: { checked: false },
                  items: [],
                },
              ],
            },
            { content: 'Finish', meta: { checked: false }, items: [] },
          ],
        },
      },
    ]);
  });

  it('identifies skipped quote children and inline elements separately from supported blocks', () => {
    const { data, stats, warnings } = convertMarkdownToEditorJs(
      [
        '> Keep this text.',
        '>',
        '>     skipped code',
        '',
        '- [Keep ![icon](/image.png)](/docs)',
        '',
        '```sh',
        'keep this code',
        '```',
      ].join('\n')
    );

    expect(warnings).toEqual([
      'Unsupported element type "code" in blockquotes was skipped.',
      'Unsupported element type "image" in inline text was skipped.',
    ]);
    expect(stats.unsupportedElements).toEqual(['code', 'image']);
    expect(data.blocks).toMatchObject([
      { type: 'quote', data: { text: 'Keep this text.' } },
      {
        type: 'list',
        data: { items: [{ content: '<a href="/docs">Keep </a>' }] },
      },
      { type: 'code', data: { code: 'keep this code' } },
    ]);
  });

  it('turns markdown images into placeholder image blocks and warnings', () => {
    const result = convertMarkdownToEditorJs(
      '![Alt text](https://example.com/image.png)'
    );

    expect(result.stats.imagePlaceholders).toBe(1);
    expect(result.data.blocks[0]?.type).toBe('image');
    expect(result.warnings[0]).toContain('placeholder');
  });

  it('keeps fenced code filename metadata when present', () => {
    const result = convertMarkdownToEditorJs(
      '```tsx filename="app/layout.tsx"\nexport default function Layout() {}\n```'
    );

    expect(result.data.blocks[0]).toMatchObject({
      type: 'code',
      data: {
        filename: 'app/layout.tsx',
        language: 'tsx',
      },
    });
  });
});
