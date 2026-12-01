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
