import {
  convertMarkdownToEditorJs,
  convertParsedMarkdown,
  parseMarkdownForImport,
} from '@bubbles/markdown-editor/import';
import { describe, expect, it } from 'vitest';

describe('server Markdown import', () => {
  it('converts an inspected tree with the same block data as the editor', () => {
    const source =
      '## Example\n\nUse **stable** ordering.\n\n- First\n- Second';
    const tree = parseMarkdownForImport(source);
    expect(tree.children.map((node) => node.type)).toEqual([
      'heading',
      'paragraph',
      'list',
    ]);
    const converted = convertParsedMarkdown(tree);
    const editor = convertMarkdownToEditorJs(source);
    expect(converted.warnings).toEqual([]);
    expect(converted.data.blocks.map((block) => block.data)).toEqual(
      editor.data.blocks.map((block) => block.data)
    );
    expect(
      converted.data.blocks.every(
        (block) => block.tunes?.markdownImport?.literalText
      )
    ).toBe(true);
  });

  it('preserves image warnings so a server can decline lossy conversions', () => {
    const result = convertParsedMarkdown(
      parseMarkdownForImport('![example](https://example.invalid/a.png)')
    );
    expect(result.stats.imagePlaceholders).toBe(1);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});
