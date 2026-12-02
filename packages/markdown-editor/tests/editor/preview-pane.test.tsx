import type { OutputData } from '@editorjs/editorjs';

import { renderStoredMarkdown } from '@bubbles/markdown-renderer/preview';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PreviewPane } from '../../src/components/preview-pane';
import { useScrollSync } from '../../src/hooks/use-scroll-sync';

vi.mock('@bubbles/markdown-renderer/preview', { spy: true });
vi.mock('../../src/hooks/use-scroll-sync', () => ({ useScrollSync: vi.fn() }));

/**
 * Build a one-block editor view to exercise the real serializer and renderer.
 * The stable ID also lets the test track scroll anchors across text edits.
 */
function previewOf(text: string) {
  const output: OutputData = {
    blocks: [{ id: 'intro', type: 'header', data: { level: 1, text } }],
  };
  return (
    <PreviewPane
      editorContent={output}
      editorHolderRef={{ current: null }}
      editorScrollRef={{ current: null }}
    />
  );
}

describe('PreviewPane', () => {
  it('updates the visible text and scroll anchors together in the same pane', () => {
    const { rerender } = render(previewOf('First title'));
    const pane = screen.getByTestId('markdown-editor-preview');
    const heading = screen.getByRole('heading', { name: 'First title' });
    expect(heading.closest('[data-block-id]')).toHaveAttribute(
      'data-block-id',
      'intro'
    );

    rerender(previewOf('Edited title'));
    expect(screen.getByTestId('markdown-editor-preview')).toBe(pane);
    expect(screen.getByRole('heading', { name: 'Edited title' })).toBeVisible();
    expect(screen.queryByText('First title')).toBeNull();
    expect(useScrollSync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        enabled: true,
        blockIds: ['intro'],
        contentVersion: expect.stringContaining('# Edited title'),
      })
    );
  });

  it('shows a rendering error and recovers when the author edits again', () => {
    vi.mocked(renderStoredMarkdown).mockImplementationOnce(() => {
      throw new Error('Invalid markup');
    });
    const { rerender } = render(previewOf('First title'));
    expect(screen.getByRole('status')).toHaveTextContent('Invalid markup');
    expect(useScrollSync).toHaveBeenLastCalledWith(
      expect.objectContaining({ enabled: false })
    );

    rerender(previewOf('Valid title'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Valid title' })).toBeVisible();
  });
});
