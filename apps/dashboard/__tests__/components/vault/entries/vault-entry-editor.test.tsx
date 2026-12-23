import type { MarkdownEditorProps } from '@bubbles/markdown-editor';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { VaultEntryEditor } from '@/components/vault/entries/vault-entry-editor';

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

  it('renders the selected category label instead of the raw ID', () => {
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

    expect(screen.getByText('Basics / HTML')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vorschau' })).toHaveAttribute(
      'href',
      '/de/vault/preview/entry-id'
    );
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
        draftStorageScope: 'vault-entry:entry-id',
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
              topLevelSlug: 'advanced',
              childSlug: null,
            },
          ]}
        />
      );
      expect(loader).toHaveBeenCalledWith(
        mode === 'edit' ? 'vault-entry:entry-id' : 'vault-entry:create'
      );
      expect(screen.getByRole('combobox')).toHaveTextContent('Advanced');
      expect(markdownEditorPropsMock.mock.lastCall?.[0].draftMetadata).toEqual({
        primaryCategoryId: 'category-b',
      });
    }
  );

  it.each([undefined, 'deleted'])(
    'falls back to an available category for an older or removed category (%s)',
    (primaryCategoryId) => {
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
      expect(markdownEditorPropsMock.mock.lastCall?.[0].draftMetadata).toEqual({
        primaryCategoryId: 'category-a',
      });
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

  it('asks before replacing another active create draft session', () => {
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
        mode="create"
      />
    );

    expect(screen.getByText('Aktuellen Entwurf ersetzen?')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Weiter bearbeiten' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Neu beginnen' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mock submit' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Weiter bearbeiten' }));

    expect(
      screen.getByRole('button', { name: 'Mock submit' })
    ).toBeInTheDocument();
  });

  it('skips the replace dialog when reopening the current create draft item', () => {
    peekCreateDraftMock.mockReturnValue({
      scope: 'vault-entry:create',
    });
    searchParamsMock.mockReturnValue(new URLSearchParams('draft=resume'));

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

  it('asks before replacing another active edit draft session', () => {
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

    expect(screen.getByText('Aktuellen Entwurf ersetzen?')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mock submit' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Zum Entwurf' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ersetzen' }));

    expect(clearEditDraftMock).toHaveBeenCalledTimes(1);
    expect(clearCreateDraftMock).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Mock submit' })
    ).toBeInTheDocument();
  });
});
