import type { MarkdownEditorProps } from '@bubbles/markdown-editor';
import type { ReactElement } from 'react';

import {
  fireEvent,
  render as renderEditor,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DraftOwner } from '@/components/vault/entries/draft-context';
import { VaultEntryEditor } from '@/components/vault/entries/vault-entry-editor';

function render(editor: ReactElement) {
  return renderEditor(<DraftOwner value="author">{editor}</DraftOwner>);
}

const pushMock = vi.fn();
const refreshMock = vi.fn();
const toastErrorMock = vi.fn<(message: string) => void>();
const createEditorImageUploaderMock = vi.fn(() => ({ uploadByFile: vi.fn() }));
const markdownEditorPropsMock = vi.fn<(props: MarkdownEditorProps) => void>();
const clearCreateDraftMock = vi.fn();
const clearEditDraftMock = vi.fn();
const peekCreateDraftMock = vi.fn();
const peekEditDraftMock = vi.fn();
const loadCreateDraftMock = vi.fn();
const loadEditDraftMock = vi.fn();
const searchParamsMock = vi.fn(() => new URLSearchParams());
const originalFetch = globalThis.fetch;

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
  useSearchParams: () => searchParamsMock(),
}));

vi.mock('@bubbles/ui/lib/sonner', () => ({
  toast: {
    error: (message: string) => toastErrorMock(message),
    success: vi.fn(),
  },
}));

vi.mock('@bubbles/markdown-editor', () => ({
  clearCreateDraft: () => clearCreateDraftMock(),
  clearEditDraft: () => clearEditDraftMock(),
  createEditorImageUploader: () => createEditorImageUploaderMock(),
  MarkdownEditor: (props: MarkdownEditorProps) => {
    markdownEditorPropsMock(props);

    return (
      <button
        type="button"
        onClick={() => {
          void props.onSuccess?.({
            description: 'Meta description',
            editorContent: {
              blocks: [],
              time: 1,
              version: '2.31.0',
            },
            isEditMode: props.isEditMode ?? false,
            serializedContent: '# Entry',
            slug: 'basics/git',
            status: 'published',
            tags: ['git', 'basics'],
            title: 'Git Basics',
          });
        }}>
        Mock submit
      </button>
    );
  },
  loadCreateDraft: (scope: string) => loadCreateDraftMock(scope),
  loadEditDraft: (scope: string) => loadEditDraftMock(scope),
  peekCreateDraft: () => peekCreateDraftMock(),
  peekEditDraft: () => peekEditDraftMock(),
}));

describe('VaultEntryEditor', () => {
  beforeEach(() => {
    window.localStorage.clear();
    pushMock.mockReset();
    refreshMock.mockReset();
    toastErrorMock.mockReset();
    createEditorImageUploaderMock.mockClear();
    markdownEditorPropsMock.mockClear();
    clearCreateDraftMock.mockReset();
    clearEditDraftMock.mockReset();
    peekCreateDraftMock.mockReset();
    peekEditDraftMock.mockReset();
    loadCreateDraftMock.mockReset();
    loadEditDraftMock.mockReset();
    searchParamsMock.mockReset();
    peekCreateDraftMock.mockReturnValue(null);
    peekEditDraftMock.mockReturnValue(null);
    searchParamsMock.mockReturnValue(new URLSearchParams());
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'entry-id',
        slug: 'basics/git',
      }),
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('passes a fixed prefix to the editor without a redundant selector or preview button', () => {
    render(
      <VaultEntryEditor
        categories={[
          {
            id: 'category-a',
            label: 'Basics / HTML',
            name: 'HTML',
            topLevelSlug: 'basics',
            childSlug: 'html',
          },
        ]}
        initialData={{
          id: 'entry-id',
          title: 'Tables',
          slug: 'basics/html/tables',
          description: 'HTML tables',
          tags: ['html'],
          status: 'published',
          primaryCategoryId: 'category-a',
          editorContent: {
            blocks: [],
            time: 1,
            version: '2.31.0',
          },
        }}
        mode="edit"
      />
    );

    expect(markdownEditorPropsMock.mock.lastCall?.[0].slugPrefix).toBe(
      'basics/html'
    );
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Vorschau' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText('category-a')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Als Entwurf duplizieren')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Eintrag endgültig entfernen')
    ).not.toBeInTheDocument();
  });

  it('sends description, tags, category, and scoped draft props when saving', async () => {
    const fetchMock = globalThis.fetch as unknown as ReturnType<typeof vi.fn>;

    render(
      <VaultEntryEditor
        categories={[
          {
            id: 'category-a',
            label: 'Basics',
            name: 'Basics',
            topLevelSlug: 'basics',
            childSlug: null,
          },
        ]}
        initialData={{
          id: 'entry-id',
          title: 'Git Basics',
          slug: 'basics/git',
          description: 'Existing meta',
          tags: ['git'],
          status: 'published',
          primaryCategoryId: 'category-a',
          editorContent: {
            blocks: [],
            time: 1,
            version: '2.31.0',
          },
        }}
        mode="edit"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mock submit' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    expect(markdownEditorPropsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        draftStorageScope: 'vault-local:author:edit:entry-id',
        draftStorage: expect.objectContaining({ save: expect.any(Function) }),
      })
    );
    expect(fetchMock).toHaveBeenCalledWith('/api/vault/entries/entry-id', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        description: 'Meta description',
        editorContent: {
          blocks: [],
          time: 1,
          version: '2.31.0',
        },
        isEditMode: true,
        serializedContent: '# Entry',
        slug: 'basics/git',
        status: 'published',
        tags: ['git', 'basics'],
        title: 'Git Basics',
        primaryCategoryId: 'category-a',
      }),
    });
    expect(pushMock).toHaveBeenCalledWith('/de/vault/entries?entry=updated');
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it.each(['create', 'edit'] as const)(
    'restores a valid category from the matching %s draft',
    (mode) => {
      searchParamsMock.mockReturnValue(new URLSearchParams('draft=resume'));
      const loader = mode === 'edit' ? loadEditDraftMock : loadCreateDraftMock;
      loader.mockReturnValue({
        draftMetadata: { primaryCategoryId: 'category-b' },
      });
      render(
        <VaultEntryEditor
          mode={mode}
          initialData={
            mode === 'edit'
              ? {
                  id: 'entry-id',
                  slug: 'saved',
                  title: 'Saved title',
                  description: '',
                  tags: [],
                  status: 'unpublished',
                  primaryCategoryId: 'category-a',
                  editorContent: { blocks: [] },
                }
              : undefined
          }
          categories={[
            {
              id: 'category-a',
              label: 'Basics',
              name: 'Basics',
              topLevelSlug: 'basics',
              childSlug: null,
            },
            {
              id: 'category-b',
              label: 'Advanced',
              name: 'Advanced',
              topLevelSlug: 'basics',
              childSlug: 'advanced',
            },
          ]}
        />
      );
      expect(loader).toHaveBeenCalledWith(
        mode === 'edit' ? 'vault-entry:entry-id' : 'vault-entry:create'
      );
      expect(markdownEditorPropsMock.mock.lastCall?.[0].slugPrefix).toBe(
        'basics/advanced'
      );
      expect(markdownEditorPropsMock.mock.lastCall?.[0].draftMetadata).toEqual({
        primaryCategoryId: 'category-b',
      });
    }
  );

  it.each([undefined, 'deleted'])(
    'requires a new choice instead of silently assigning a different category (%s)',
    (primaryCategoryId) => {
      searchParamsMock.mockReturnValue(new URLSearchParams('draft=resume'));
      loadCreateDraftMock.mockReturnValue({
        draftMetadata: { primaryCategoryId },
      });
      render(
        <VaultEntryEditor
          categories={[
            {
              id: 'category-a',
              label: 'Basics',
              name: 'Basics',
              topLevelSlug: 'basics',
              childSlug: null,
            },
          ]}
        />
      );
      expect(markdownEditorPropsMock).not.toHaveBeenCalled();
      expect(
        screen.getByRole('heading', {
          name: 'Erst eine Unterkategorie anlegen',
        })
      ).toBeInTheDocument();
      expect(clearCreateDraftMock).not.toHaveBeenCalled();
    }
  );

  it.each(['', 'categoryId=parent', 'categoryId=missing'])(
    'blocks a direct new URL without a valid pair (%s)',
    async (query) => {
      searchParamsMock.mockReturnValue(new URLSearchParams(query));
      render(
        <VaultEntryEditor
          categories={[
            {
              id: 'parent',
              name: 'Basics',
              label: 'Basics',
              topLevelSlug: 'basics',
              childSlug: null,
            },
            {
              id: 'child',
              name: 'HTML',
              label: 'Basics / HTML',
              topLevelSlug: 'basics',
              childSlug: 'html',
            },
          ]}
        />
      );
      expect(
        await screen.findByRole('dialog', { name: 'Neuer Eintrag' })
      ).toBeVisible();
      expect(
        screen.getByRole('button', { name: 'Editor öffnen' })
      ).toBeDisabled();
      expect(markdownEditorPropsMock).not.toHaveBeenCalled();
      expect(window.localStorage.length).toBe(0);
    }
  );

  it('allows an existing create draft while editing another entry', () => {
    peekCreateDraftMock.mockReturnValue({
      scope: 'vault-entry:create',
    });

    render(
      <VaultEntryEditor
        categories={[
          {
            id: 'category-a',
            label: 'Basics',
            name: 'Basics',
            topLevelSlug: 'basics',
            childSlug: null,
          },
        ]}
        initialData={{
          id: 'entry-id',
          title: 'Git Basics',
          slug: 'basics/git',
          description: 'Existing meta',
          tags: ['git'],
          status: 'published',
          primaryCategoryId: 'category-a',
          editorContent: {
            blocks: [],
            time: 1,
            version: '2.31.0',
          },
        }}
        mode="edit"
      />
    );

    expect(
      screen.queryByText('Aktuellen Entwurf ersetzen?')
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Mock submit' })
    ).toBeInTheDocument();
  });

  it('starts a new post without replacing or loading an earlier create draft', () => {
    searchParamsMock.mockReturnValue(
      new URLSearchParams(
        'draft=999999999999999999999999&categoryId=category-a'
      )
    );
    const legacy = JSON.stringify({
      scope: 'vault-entry:create',
      title: 'Keep this draft',
    });
    window.localStorage.setItem('editor-create-draft', legacy);
    peekCreateDraftMock.mockReturnValue({
      scope: 'vault-entry:create',
    });

    render(
      <VaultEntryEditor
        categories={[
          {
            id: 'category-a',
            label: 'Basics',
            name: 'Basics',
            topLevelSlug: 'basics',
            childSlug: 'html',
          },
        ]}
        mode="create"
      />
    );

    expect(screen.queryByText('Aktuellen Entwurf ersetzen?')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Mock submit' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Vorschau' })
    ).not.toBeInTheDocument();
    expect(markdownEditorPropsMock.mock.lastCall?.[0].slugPrefix).toBe(
      'basics/html'
    );
    const storage = markdownEditorPropsMock.mock.lastCall?.[0].draftStorage;
    expect(storage?.load()).toBeNull();
    storage?.save({ description: 'A new idea' });
    expect(window.localStorage.getItem('editor-create-draft')).toEqual(legacy);
    expect(
      window.localStorage.getItem(
        'vault-local:author:create:999999999999999999999999'
      )
    ).toContain('A new idea');
    expect(clearCreateDraftMock).not.toHaveBeenCalled();
    expect(loadCreateDraftMock).not.toHaveBeenCalled();
  });

  it('explicitly reopens a previous create draft without replacing it', () => {
    loadCreateDraftMock.mockReturnValue({ title: 'Legacy draft' });
    peekCreateDraftMock.mockReturnValue({
      scope: 'vault-entry:create',
    });
    searchParamsMock.mockReturnValue(
      new URLSearchParams('draft=resume&categoryId=category-a')
    );

    render(
      <VaultEntryEditor
        categories={[
          {
            id: 'category-a',
            label: 'Basics',
            name: 'Basics',
            topLevelSlug: 'basics',
            childSlug: 'html',
          },
        ]}
        mode="create"
      />
    );

    expect(
      screen.queryByText('Aktuellen Entwurf ersetzen?')
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Mock submit' })
    ).toBeInTheDocument();
  });

  it('edits a second post without modifying the first local draft', () => {
    const earlier = JSON.stringify({
      scope: 'vault-entry:other-entry',
      title: 'Existing draft',
    });
    window.localStorage.setItem('editor-edit-draft', earlier);
    peekEditDraftMock.mockReturnValue({
      scope: 'vault-entry:other-entry',
    });

    render(
      <VaultEntryEditor
        categories={[
          {
            id: 'category-a',
            label: 'Basics',
            name: 'Basics',
            topLevelSlug: 'basics',
            childSlug: null,
          },
        ]}
        initialData={{
          id: 'entry-id',
          title: 'Git Basics',
          slug: 'basics/git',
          description: 'Existing meta',
          tags: ['git'],
          status: 'published',
          primaryCategoryId: 'category-a',
          editorContent: {
            blocks: [],
            time: 1,
            version: '2.31.0',
          },
        }}
        mode="edit"
      />
    );

    expect(screen.queryByText('Aktuellen Entwurf ersetzen?')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Mock submit' })
    ).toBeInTheDocument();
    const storage = markdownEditorPropsMock.mock.lastCall?.[0].draftStorage;
    storage?.save({ description: 'A different article' });
    expect(
      window.localStorage.getItem('vault-local:author:edit:entry-id')
    ).toContain('A different article');
    storage?.clear();
    expect(
      window.localStorage.getItem('vault-local:author:edit:entry-id')
    ).toBeNull();
    expect(window.localStorage.getItem('editor-edit-draft')).toEqual(earlier);
    expect(clearEditDraftMock).not.toHaveBeenCalled();
    expect(clearCreateDraftMock).not.toHaveBeenCalled();
  });
});
