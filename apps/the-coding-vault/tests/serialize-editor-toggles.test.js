import { expect, test } from 'bun:test';

import ConvertEditorJsToMDX from '../components/layout/admin/editor/convert-editor-js-to-mdx';

test('keeps the public entry toggle hierarchy and its following sibling', () => {
  const result = ConvertEditorJsToMDX({
    blocks: [
      { type: 'toggle', data: { text: 'Outer', items: 2 } },
      { type: 'toggle', data: { text: 'Inner', items: 1 } },
      { type: 'paragraph', data: { text: 'Inside' } },
      { type: 'paragraph', data: { text: 'Outside' } },
    ],
  });
  expect(result).toBe(
    [
      '<VaultDetailsToggle text="Outer">',
      '<VaultDetailsToggle text="Inner">',
      'Inside',
      '</VaultDetailsToggle>',
      '</VaultDetailsToggle>',
      'Outside',
    ].join('\n\n')
  );
});
