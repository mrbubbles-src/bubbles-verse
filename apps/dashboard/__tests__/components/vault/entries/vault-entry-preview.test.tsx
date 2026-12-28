import type { MarkdownEditorDraft } from '@bubbles/markdown-editor';

import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { VaultEntryPreview } from '@/components/vault/entries/vault-entry-preview';

const loadCreateDraftMock =
  vi.fn<(scope?: string) => MarkdownEditorDraft | null>();
const loadEditDraftMock =
  vi.fn<(scope?: string) => MarkdownEditorDraft | null>();
const serializeToMdxMock =
  vi.fn<(draft: MarkdownEditorDraft['content']) => string>();

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('draft=resume'),
}));
vi.mock('@bubbles/markdown-editor', () => ({
  CREATE_DRAFT_KEY: 'editor-create-draft',
  EDIT_DRAFT_KEY: 'editor-edit-draft',
  loadCreateDraft: (scope?: string) => loadCreateDraftMock(scope),
  loadEditDraft: (scope?: string) => loadEditDraftMock(scope),
  serializeToMdx: (content: MarkdownEditorDraft['content']) =>
    serializeToMdxMock(content),
}));

vi.mock('@bubbles/markdown-renderer/preview', () => ({
  MdxRenderer: ({
    content,
    articlePreview,
  }: {
    content: string;
    articlePreview: { origin: string | null; path?: string };
  }) => (
    <div
      data-testid="mdx-renderer"
      data-origin={articlePreview.origin}
      data-path={articlePreview.path}>
      {content}
    </div>
  ),
}));

describe('VaultEntryPreview', () => {
  beforeEach(() => {
    loadCreateDraftMock.mockReset();
    loadEditDraftMock.mockReset();
    serializeToMdxMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('renders the fullscreen preview from the active create draft', async () => {
    loadCreateDraftMock.mockReturnValue({
      content: {
        blocks: [],
        time: 1,
        version: '2.31.0',
      },
      description: 'Ungespeicherte Vorschau',
      status: 'unpublished',
      title: 'Draft aus dem Browser',
    });
    serializeToMdxMock.mockReturnValue('# Draft body');

    render(<VaultEntryPreview draftScope="vault-entry:create" mode="create" />);

    await waitFor(() => {
      expect(loadCreateDraftMock).toHaveBeenCalledWith('vault-entry:create');
    });

    expect(
      screen.getByRole('heading', { name: 'Draft aus dem Browser' })
    ).toBeInTheDocument();
    expect(screen.getByText('Ungespeicherte Vorschau')).toBeInTheDocument();
    expect(screen.getByTestId('mdx-renderer')).toHaveTextContent(
      '# Draft body'
    );
    expect(screen.getByTestId('mdx-renderer')).not.toHaveAttribute('data-path');
  });

  it('uses the edited slug and paired Vault for a localized preview', async () => {
    vi.stubEnv('NEXT_PUBLIC_CODING_VAULT_APP_URL', 'https://paired.example/');
    loadEditDraftMock.mockReturnValue({
      content: { blocks: [], time: 1, version: '2.31.0' },
      title: 'Edited',
      slug: 'ui/react/new',
      status: 'unpublished',
    });
    serializeToMdxMock.mockReturnValue('# Edited');
    render(
      <LanguageProvider language="en">
        <VaultEntryPreview
          draftScope="vault-entry:entry-id"
          fallbackSlug="ui/react/old"
          fallbackSerializedContent="# Old"
          mode="edit"
        />
      </LanguageProvider>
    );
    const preview = await screen.findByText('# Edited');
    expect(preview).toHaveAttribute('data-origin', 'https://paired.example');
    expect(preview).toHaveAttribute('data-path', '/en/vault/ui/react/new');
  });

  it.each([
    ['legacy', '/de/vault/legacy'],
    ['css/Größen & Maße', '/de/vault/css/Gr%C3%B6%C3%9Fen%20%26%20Ma%C3%9Fe'],
    ['old/examples/a?b#c%', '/de/vault/old/examples/a%3Fb%23c%25'],
  ])('keeps the saved path %s with and without a local draft', (slug, path) => {
    loadEditDraftMock.mockReturnValue(null);
    render(
      <VaultEntryPreview
        draftScope="vault-entry:entry-id"
        fallbackSlug={slug}
        fallbackSerializedContent="# Saved"
        mode="edit"
      />
    );
    expect(screen.getByText('# Saved')).toHaveAttribute('data-path', path);

    loadEditDraftMock.mockReturnValue({
      content: { blocks: [], time: 1, version: '2.31.0' },
      title: 'Edited',
      slug,
      status: 'unpublished',
    });
    serializeToMdxMock.mockReturnValue('# Edited');
    fireEvent(window, new StorageEvent('storage'));
    expect(screen.getByText('# Edited')).toHaveAttribute('data-path', path);
  });

  it.each(['a//b', './example', 'css/../example', 'a'.repeat(241)])(
    'does not use an unusable saved path (%s)',
    (slug) => {
      loadEditDraftMock.mockReturnValue(null);
      render(
        <VaultEntryPreview
          draftScope="vault-entry:entry-id"
          fallbackSlug={slug}
          fallbackSerializedContent="# Saved"
          mode="edit"
        />
      );
      expect(screen.getByText('# Saved')).not.toHaveAttribute('data-path');
    }
  );

  it('does not treat a changed incomplete draft path as a saved legacy slug', () => {
    loadEditDraftMock.mockReturnValue({
      content: { blocks: [], time: 1, version: '2.31.0' },
      title: 'Edited',
      slug: 'incomplete',
      status: 'unpublished',
    });
    serializeToMdxMock.mockReturnValue('# Edited');
    render(
      <VaultEntryPreview
        draftScope="vault-entry:entry-id"
        fallbackSlug="legacy"
        fallbackSerializedContent="# Saved"
        mode="edit"
      />
    );
    expect(screen.getByText('# Edited')).not.toHaveAttribute('data-path');
  });

  it('falls back to persisted content when no edit draft exists', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('NEXT_PUBLIC_CODING_VAULT_APP_URL', '');
    vi.stubEnv('NEXT_PUBLIC_VAULT_APP_URL', '');
    vi.stubEnv('NEXT_PUBLIC_BUBBLES_DEV_PORTS', 'the-coding-vault=3101');
    loadEditDraftMock.mockReturnValue(null);

    render(
      <VaultEntryPreview
        draftScope="vault-entry:entry-id"
        fallbackDescription="Gespeicherte Beschreibung"
        fallbackSlug="react/rendering"
        fallbackSerializedContent="# Gespeichert"
        fallbackTitle="Gespeicherter Eintrag"
        mode="edit"
      />
    );

    await waitFor(() => {
      expect(loadEditDraftMock).toHaveBeenCalledWith('vault-entry:entry-id');
    });

    expect(
      screen.getByRole('heading', { name: 'Gespeicherter Eintrag' })
    ).toBeInTheDocument();
    expect(screen.getByText('Gespeicherte Beschreibung')).toBeInTheDocument();
    expect(screen.getByTestId('mdx-renderer')).toHaveTextContent(
      '# Gespeichert'
    );
    expect(screen.getByTestId('mdx-renderer')).toHaveAttribute(
      'data-origin',
      'http://vault.mrbubbles.test:3101'
    );
    expect(screen.getByTestId('mdx-renderer')).toHaveAttribute(
      'data-path',
      '/de/vault/react/rendering'
    );
  });
});
