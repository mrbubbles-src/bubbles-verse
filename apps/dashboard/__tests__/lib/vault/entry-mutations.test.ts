import type { MarkdownEditorSubmitData } from '@bubbles/markdown-editor';

import { mutateVaultEntry } from '@/lib/vault/entry-mutations';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.fn<typeof fetch>();
const saved = {
  mode: 'create',
  primaryCategoryId: 'one',
  payload: {
    title: 'Example',
    description: 'Note',
    slug: 'example',
    editorContent: { blocks: [] },
    serializedContent: '## Hello',
    tags: [],
    status: 'published',
    isEditMode: false,
  },
} satisfies {
  mode: 'create';
  primaryCategoryId: string;
  payload: MarkdownEditorSubmitData;
};

describe('Vault entry transport', () => {
  beforeEach(() => {
    request.mockReset();
    vi.stubGlobal('fetch', request);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it('leaves a successful response body unread, including when there is no content', async () => {
    const response = new Response(null, { status: 204 });
    const read = vi.spyOn(response, 'json');
    request.mockResolvedValue(response);
    expect(await mutateVaultEntry({ mode: 'delete', id: 'one' })).toBeNull();
    expect(read).not.toHaveBeenCalled();
  });
  it('extracts an explicit server rejection without treating it as success', async () => {
    request.mockResolvedValue(
      Response.json({ message: 'Slug vergeben' }, { status: 409 })
    );
    expect(await mutateVaultEntry(saved)).toBe('Slug vergeben');
    expect(request).toHaveBeenCalledWith(
      '/api/vault/entries',
      expect.objectContaining({ method: 'POST' })
    );
  });
  it('handles invalid error payloads and still permits a retry after a network interruption', async () => {
    request
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(new Response('<html>', { status: 500 }))
      .mockResolvedValueOnce(Response.json({ message: 42 }, { status: 422 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    for (let i = 0; i < 3; i += 1) {
      expect(await mutateVaultEntry(saved)).toMatch(/nicht gespeichert/);
    }
    expect(await mutateVaultEntry(saved)).toBeNull();
  });
});
