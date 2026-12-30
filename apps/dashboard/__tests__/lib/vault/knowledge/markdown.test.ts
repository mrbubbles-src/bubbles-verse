import {
  importDocument,
  outline,
  replaceSection,
  sectionText,
} from '@/lib/vault/knowledge/markdown';

import { describe, expect, it } from 'vitest';

const sample =
  'Intro.\n\n## **Ordering**\n\nUse `id`.\n\n### Count\n\nCount matching rows.';

describe('knowledge import', () => {
  it('uses the editor import and the existing block validator', () => {
    const result = importDocument(sample + '\n\n```sql\nSELECT 1\n```');
    expect(result.editorContent.blocks.map((block) => block.type)).toEqual([
      'paragraph',
      'header',
      'paragraph',
      'header',
      'paragraph',
      'code',
    ]);
    expect(result.editorContent.blocks[1]?.data.text).toBe('<b>Ordering</b>');
    expect(outline(result.serializedContent)).toEqual([
      { id: 's1', title: '', level: 0 },
      { id: 's2', title: 'Ordering', level: 2 },
      { id: 's3', title: 'Count', level: 3 },
    ]);
    expect(sectionText(sample, 's2')).toBe('## **Ordering**\n\nUse `id`.');
    expect(() => sectionText(sample, 's4')).toThrow('not_found');
  });
  it('keeps fenced examples literal and handles GFM lists and table rows', () => {
    const source =
      '## Example\n\n- One\n- Two\n\n| A | B |\n|---|---|\n| x | y |\n\n```html\n<img src="no">\n# Not a heading\n```';
    expect(
      importDocument(source).editorContent.blocks.map((b) => b.type)
    ).toEqual(['header', 'list', 'table', 'code']);
    expect(outline(source)).toHaveLength(1);
  });
  it.each([
    '',
    ' ',
    'x\u0000y',
    '<script>alert(1)</script>',
    'Try <a>html</a>',
    '![external](https://example.invalid/a.png)',
    '[unsafe](javascript:alert)',
    '[tracker](http://example.invalid)',
    '[credentials](https://x:y@example.invalid)',
    '#### Truncated',
    '2. Custom start',
    '```ts unsafe="meta"\ntext\n```',
    'ü'.repeat(4100),
    Array.from({ length: 65 }, (_, i) => '## ' + i).join('\n\n'),
  ])('declines lossy, active and over-limit content %#', (source) => {
    expect(() => importDocument(source)).toThrow('invalid');
  });
  it('changes only the selected section and retains other block identities and metadata', () => {
    const original = importDocument(sample);
    const before = structuredClone(original);
    const next = replaceSection(
      original,
      's2',
      '## Ordering\n\nOrder first.\n\n- Then filter.'
    );
    expect(next.serializedContent).toBe(
      'Intro.\n\n## Ordering\n\nOrder first.\n\n- Then filter.\n\n### Count\n\nCount matching rows.'
    );
    expect(next.editorContent.blocks[0]).toEqual(
      original.editorContent.blocks[0]
    );
    expect(next.editorContent.blocks.slice(-2)).toEqual(
      original.editorContent.blocks.slice(-2)
    );
    expect(original).toEqual(before);
  });
  it('rejects unknown, mismatched and unterminated replacements', () => {
    const original = importDocument(sample);
    expect(() => replaceSection(original, 's6', 'Section')).toThrow(
      'not_found'
    );
    expect(() => replaceSection(original, 's2', 'Text only')).toThrow(
      'invalid'
    );
    expect(() =>
      replaceSection(original, 's2', '## Ordering\n\n```sql\nSELECT 1')
    ).toThrow('invalid');
    expect(() =>
      replaceSection(
        { ...original, editorContent: { blocks: [] } },
        's2',
        '## Ordering'
      )
    ).toThrow('invalid');
  });
});
