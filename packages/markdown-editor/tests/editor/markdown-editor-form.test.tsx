import type { OutputData } from '@editorjs/editorjs';

import { useState } from 'react';

import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  EditorRenderFormProps,
  MarkdownEditorInitialData,
  MarkdownEditorSubmitData,
} from '../../src/types/editor';
import { MarkdownEditor } from '../../src/components/markdown-editor';
import { CREATE_DRAFT_KEY, EDIT_DRAFT_KEY } from '../../src/lib/draft-storage';

const INITIAL_OUTPUT: OutputData = {
  blocks: [
    {
      id: 'intro-heading',
      type: 'header',
      data: {
        level: 1,
        text: 'Story Driven Editor',
      },
    },
    {
      id: 'intro-body',
      type: 'paragraph',
      data: {
        text: 'Body copy',
      },
    },
  ],
  time: 123,
  version: '2.31.0',
};

const INITIAL_DATA: MarkdownEditorInitialData = {
  content: INITIAL_OUTPUT,
  description: 'Existing description',
  slug: 'existing-slug',
  status: 'published',
  tags: ['ref', 'story'],
  title: 'Existing title',
};

const latestOutput: OutputData = INITIAL_OUTPUT;

class MockEditorJs {
  static instances: MockEditorJs[] = [];
  static destroyConnectedStates: boolean[] = [];

  public isReady: Promise<void>;
  public readonly change?: (api: {
    saver: { save: () => Promise<OutputData> };
  }) => Promise<void>;
  private currentOutput: OutputData;
  private readonly destroyMock: () => void;
  private readonly holder: HTMLElement | null;
  public readonly renderMock: (data: OutputData) => Promise<void>;
  public readonly blocks: {
    render: (data: OutputData) => Promise<void>;
  };

  constructor(config: {
    data?: OutputData;
    holder?: Element | string;
    onReady?: () => void;
    onChange?: MockEditorJs['change'];
  }) {
    this.change = config.onChange;
    MockEditorJs.instances.push(this);
    this.currentOutput = config.data ?? latestOutput;
    this.destroyMock = vi.fn();
    this.holder = config.holder instanceof HTMLElement ? config.holder : null;
    this.renderMock = vi.fn(async (data: OutputData) => {
      this.currentOutput = data;
    });
    this.blocks = {
      render: async (data: OutputData) => {
        this.currentOutput = data;
      },
    };
    this.isReady = Promise.resolve().then(() => {
      config.onReady?.();
    });
  }

  async save() {
    return this.currentOutput;
  }

  async render(data: OutputData) {
    await this.renderMock(data);
  }

  destroy() {
    MockEditorJs.destroyConnectedStates.push(Boolean(this.holder?.isConnected));
    this.destroyMock();
  }
}

vi.mock('../../src/lib/load-editorjs', () => {
  return {
    loadEditorJs: vi.fn(async () => MockEditorJs),
  };
});

vi.mock(import('../../src/lib/editor-tools'), async (importOriginal) => {
  const actual = await importOriginal();

  return {
    ...actual,
    buildEditorTools: vi.fn(() => ({})),
    loadEditorToolRegistry: vi.fn(async () => ({})),
  };
});

function RenderFormProbe({
  editorContent,
  editorOutput,
  editorReady,
  initialData,
  isEditMode,
}: EditorRenderFormProps) {
  const [savedBlockCount, setSavedBlockCount] = useState<string>('pending');

  return (
    <section data-testid="custom-form">
      <div data-testid="editor-ready">{String(editorReady)}</div>
      <div data-testid="is-edit-mode">{String(isEditMode)}</div>
      <div data-testid="initial-title">{initialData?.title ?? 'missing'}</div>
      <div data-testid="editor-block-count">
        {String(editorContent?.blocks.length ?? 0)}
      </div>
      <div data-testid="saved-block-count">{savedBlockCount}</div>
      <button
        type="button"
        onClick={async () => {
          const output = await editorOutput();
          setSavedBlockCount(String(output?.blocks.length ?? 0));
        }}>
        Read output
      </button>
    </section>
  );
}

describe('MarkdownEditor form surface', () => {
  beforeEach(() => {
    MockEditorJs.instances = [];
    MockEditorJs.destroyConnectedStates = [];
    window.localStorage.clear();
  });

  afterEach(() => {
    MockEditorJs.instances = [];
    MockEditorJs.destroyConnectedStates = [];
    window.localStorage.clear();
  });

  it('flushes pending text when leaving a host-owned editor and only clears that slot after a successful retry', async () => {
    const session = { load: vi.fn(() => null), save: vi.fn(), clear: vi.fn() };
    const submit = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(undefined);
    const old = JSON.stringify({ title: 'Different document', scope: 'entry' });
    localStorage.setItem(CREATE_DRAFT_KEY, old);
    render(
      <MarkdownEditor
        draftStorage={session}
        draftStorageScope="entry"
        initialData={INITIAL_DATA}
        onSuccess={submit}
      />
    );
    const save = await screen.findByRole('button', { name: 'Save' });
    await waitFor(() => expect(save).toBeEnabled());
    expect(session.load).toHaveBeenCalled();
    const editor = MockEditorJs.instances.at(-1)!;
    const updated = {
      blocks: [
        {
          id: 'one',
          type: 'header',
          data: { level: 1, text: 'Last minute title' },
        },
      ],
    };
    const read = vi.spyOn(editor, 'save').mockResolvedValue(updated);
    const holder = screen.getByTestId('markdown-editor');
    fireEvent.focusOut(holder, { relatedTarget: save });
    expect(read).not.toHaveBeenCalled();
    fireEvent.input(holder);
    fireEvent.focusOut(holder, { relatedTarget: save });
    await waitFor(() =>
      expect(session.save).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Last minute title',
          content: expect.objectContaining({ blocks: updated.blocks }),
        })
      )
    );
    expect(read).toHaveBeenCalledTimes(1);
    fireEvent.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent('Save failed');
    expect(session.clear).not.toHaveBeenCalled();
    fireEvent.click(save);
    await waitFor(() => expect(session.clear).toHaveBeenCalledTimes(1));
    expect(localStorage.getItem(CREATE_DRAFT_KEY)).toEqual(old);
  });

  it('passes typed editor state into the renderForm callback', async () => {
    render(
      <MarkdownEditor
        initialData={INITIAL_DATA}
        isEditMode
        renderForm={(props) => <RenderFormProbe {...props} />}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('custom-form')).toBeInTheDocument();
      expect(screen.getByTestId('editor-ready')).toHaveTextContent('true');
    });

    expect(screen.getByTestId('is-edit-mode')).toHaveTextContent('true');
    expect(screen.getByTestId('initial-title')).toHaveTextContent(
      'Existing title'
    );
    expect(screen.getByTestId('editor-block-count')).toHaveTextContent('2');

    fireEvent.click(screen.getByRole('button', { name: 'Read output' }));

    await waitFor(() => {
      expect(screen.getByTestId('saved-block-count')).toHaveTextContent('2');
    });
  });

  it('renders the default EditorForm when no renderForm override is provided', async () => {
    render(<MarkdownEditor initialData={INITIAL_DATA} />);

    await waitFor(() => {
      expect(screen.getByText('Title')).toBeInTheDocument();
    });

    expect(screen.getByLabelText('Slug')).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toBeInTheDocument();
    expect(screen.getByLabelText('Tags')).toBeInTheDocument();
    expect(screen.getByLabelText('Status')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
  });

  it('passes slug strategy props through to the default EditorForm', async () => {
    render(
      <MarkdownEditor
        initialData={{ ...INITIAL_DATA, slug: undefined }}
        slugStrategy={({ context, title }) => [
          String(context?.section ?? ''),
          title,
        ]}
        slugStrategyContext={{ section: 'vault' }}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByDisplayValue('vault/story-driven-editor')
      ).toBeInTheDocument();
    });
  });

  it('renders the live split-pane preview from the current editor content', async () => {
    render(<MarkdownEditor initialData={INITIAL_DATA} />);

    await waitFor(() => {
      expect(screen.getByTestId('markdown-editor-preview')).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: 'Story Driven Editor' })
      ).toBeInTheDocument();
    });

    expect(screen.getByText('Body copy')).toBeInTheDocument();
  });

  it('does not re-render the initial content into a freshly created EditorJS instance', async () => {
    render(<MarkdownEditor initialData={INITIAL_DATA} />);

    await waitFor(() => {
      expect(screen.getByTestId('markdown-editor-preview')).toBeInTheDocument();
    });

    expect(MockEditorJs.instances).toHaveLength(1);
    expect(MockEditorJs.instances[0]?.renderMock).not.toHaveBeenCalled();
  });

  it('re-renders the live editor instance when initialData changes after mount', async () => {
    const nextInitialData: MarkdownEditorInitialData = {
      ...INITIAL_DATA,
      content: {
        ...INITIAL_OUTPUT,
        blocks: [
          INITIAL_OUTPUT.blocks[0]!,
          {
            id: 'next-body',
            type: 'paragraph',
            data: {
              text: 'Fresh body copy',
            },
          },
        ],
      },
    };
    const { rerender } = render(<MarkdownEditor initialData={INITIAL_DATA} />);

    await waitFor(() => {
      expect(screen.getByTestId('markdown-editor-preview')).toBeInTheDocument();
    });

    const instance = MockEditorJs.instances[0];
    expect(instance).toBeDefined();
    expect(instance?.renderMock).not.toHaveBeenCalled();

    rerender(<MarkdownEditor initialData={nextInitialData} />);

    await waitFor(() => {
      expect(instance?.renderMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Fresh body copy')).toBeInTheDocument();
    });
  });

  it('discards late output when the active edit scope changes', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <MarkdownEditor
        isEditMode
        draftStorageScope="a"
        initialData={INITIAL_DATA}
        onChange={onChange}
      />
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    );
    let finish!: (value: OutputData) => void;
    const pending = new Promise<OutputData>((resolve) => {
      finish = resolve;
    });
    const oldChange = MockEditorJs.instances[0]?.change?.({
      saver: { save: () => pending },
    });
    expect(oldChange).toBeDefined();
    rerender(
      <MarkdownEditor isEditMode draftStorageScope="b" onChange={onChange} />
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    );
    await act(async () => {
      finish(INITIAL_OUTPUT);
      await oldChange;
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByText('Body copy')).toBeNull();
    expect(
      JSON.parse(localStorage.getItem(EDIT_DRAFT_KEY) ?? '{}')
    ).toMatchObject({ scope: 'b', content: { blocks: [] } });
    expect(MockEditorJs.destroyConnectedStates).toEqual([true]);
  });

  it('prevents a background draft from replacing a read-only document', async () => {
    localStorage.setItem(
      CREATE_DRAFT_KEY,
      JSON.stringify({ content: { blocks: [] } })
    );
    render(<MarkdownEditor readOnly initialData={INITIAL_DATA} />);
    expect(await screen.findByText('Body copy')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Markdown importieren' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('retains the active draft after a rejected save and allows a retry', async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(undefined);
    render(
      <MarkdownEditor
        initialData={INITIAL_DATA}
        onSuccess={save}
        draftStorageScope="entry"
      />
    );
    const button = await screen.findByRole('button', { name: 'Save' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('Save failed');
    expect(localStorage.getItem(CREATE_DRAFT_KEY)).toContain('Body copy');
    fireEvent.click(button);
    await waitFor(() =>
      expect(localStorage.getItem(CREATE_DRAFT_KEY)).toBeNull()
    );
    expect(save).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('imports markdown files with the portal reference replacement flow', async () => {
    render(<MarkdownEditor initialData={INITIAL_DATA} />);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Markdown importieren' })
    );

    const fileInput = await screen.findByLabelText('Markdown-Datei auswählen');
    const importFile = new File(
      ['# Imported Title\n\nImported body'],
      'imported-entry.md',
      {
        type: 'text/markdown',
      }
    );

    fireEvent.change(fileInput, {
      target: { files: [importFile] },
    });

    await waitFor(() => {
      expect(screen.getByText(/Blöcke:/)).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Importieren' }));

    await waitFor(() => {
      expect(
        screen.getByText('Bestehender Inhalt wird ersetzt!')
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Trotzdem importieren' })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Imported Title' })
      ).toBeInTheDocument();
    });

    expect(screen.getByText('Imported body')).toBeInTheDocument();
  });

  it.each([
    ['de', 'published', 'Veröffentlicht'],
    ['en', 'published', 'Published'],
    ['de', 'unpublished', 'Unveröffentlicht'],
    ['en', 'unpublished', 'Unpublished'],
  ] as const)(
    'localizes %s metadata and import warnings for %s posts',
    async (language, status, displayStatus) => {
      const de = language === 'de';
      render(
        <LanguageProvider language={language}>
          <MarkdownEditor initialData={{ ...INITIAL_DATA, status }} />
        </LanguageProvider>
      );
      expect(
        await screen.findByRole('button', { name: de ? 'Speichern' : 'Save' })
      ).toBeInTheDocument();

      expect(
        screen.getByRole('combobox', { name: 'Status' })
      ).toHaveTextContent(displayStatus);
      fireEvent.click(
        await screen.findByRole('button', {
          name: de ? 'Markdown importieren' : 'Import Markdown',
        })
      );
      const fileInput = await screen.findByLabelText(
        de ? 'Markdown-Datei auswählen' : 'Choose a Markdown file'
      );
      const importFile = new File(
        ['![Hero](https://example.com/hero.png)'],
        'hero.mdx',
        {
          type: 'text/markdown',
        }
      );

      fireEvent.change(fileInput, {
        target: { files: [importFile] },
      });

      await waitFor(() => {
        expect(
          screen.getByText(de ? /Hinweise \(1\)/ : /Notes \(1\)/)
        ).toBeInTheDocument();
        expect(
          screen.getByText(
            de ? /Für „Hero“ wird ein Platzhalter eingefügt/ : /Image "Hero"/
          )
        ).toBeInTheDocument();
        expect(
          screen.getByText(de ? /Bilder:/ : /Images:/)
        ).toBeInTheDocument();
        expect(screen.getAllByText('1').length).toBeGreaterThanOrEqual(2);
      });
    }
  );

  it('serializes the default form payload through onSuccess', async () => {
    const onSuccess = vi.fn<(data: MarkdownEditorSubmitData) => void>();

    render(<MarkdownEditor initialData={INITIAL_DATA} onSuccess={onSuccess} />);

    await waitFor(() => {
      expect(screen.getByLabelText('Slug')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Updated description' },
    });
    fireEvent.change(screen.getByLabelText('Tags'), {
      target: { value: 'alpha, beta' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(onSuccess).toHaveBeenCalledWith({
      description: 'Updated description',
      editorContent: INITIAL_OUTPUT,
      isEditMode: false,
      serializedContent:
        '<div data-block-id="intro-heading">\n\n# Story Driven Editor\n\n</div>\n\n<div data-block-id="intro-body">\n\nBody copy\n\n</div>',
      slug: 'existing-slug',
      status: 'published',
      tags: ['alpha', 'beta'],
      title: 'Story Driven Editor',
    });
  });

  it('restores create-mode drafts from localStorage when the editor mounts', async () => {
    const restoredOutput: OutputData = {
      blocks: [
        {
          id: 'draft-heading',
          type: 'header',
          data: {
            level: 1,
            text: 'Restored Draft Title',
          },
        },
      ],
      time: 999,
      version: '2.31.0',
    };

    window.localStorage.setItem(
      CREATE_DRAFT_KEY,
      JSON.stringify({
        content: restoredOutput,
        description: 'Draft description',
        slug: 'restored-draft-title',
        status: 'unpublished',
        tags: ['draft'],
        title: 'Restored Draft Title',
      } satisfies MarkdownEditorInitialData)
    );

    render(
      <MarkdownEditor
        initialData={INITIAL_DATA}
        renderForm={(props) => <RenderFormProbe {...props} />}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('initial-title')).toHaveTextContent(
        'Restored Draft Title'
      );
      expect(screen.getByTestId('editor-block-count')).toHaveTextContent('1');
    });
  });

  it('restores edit-mode form fields from the separate edit draft key', async () => {
    window.localStorage.setItem(
      EDIT_DRAFT_KEY,
      JSON.stringify({
        content: {
          blocks: [
            {
              id: 'edit-draft-heading',
              type: 'header',
              data: {
                level: 1,
                text: 'Edit Draft Title',
              },
            },
          ],
          time: 111,
          version: '2.31.0',
        },
        description: 'Edit draft description',
        slug: 'edit-draft-title',
        status: 'unpublished',
        tags: ['edit', 'draft'],
        title: 'Edit Draft Title',
      } satisfies MarkdownEditorInitialData)
    );

    render(<MarkdownEditor initialData={INITIAL_DATA} isEditMode />);

    await waitFor(() => {
      expect(screen.getByLabelText('Slug')).toHaveValue('edit-draft-title');
      expect(screen.getByLabelText('Description')).toHaveValue(
        'Edit draft description'
      );
      expect(screen.getByLabelText('Tags')).toHaveValue('edit, draft');
    });

    expect(
      screen.getAllByText('Edit Draft Title').length
    ).toBeGreaterThanOrEqual(1);
  });

  it('preserves custom slugs from drafts saved before ownership was recorded', async () => {
    window.localStorage.setItem(
      EDIT_DRAFT_KEY,
      JSON.stringify({
        ...INITIAL_DATA,
        slug: 'published/permalink',
      })
    );

    render(<MarkdownEditor isEditMode />);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /save/i })).toBeEnabled()
    );
    expect(screen.getByLabelText('Slug')).toHaveValue('published/permalink');
  });

  it('retains user edits, cleared tags and app metadata after reopening the draft', async () => {
    const { unmount } = render(
      <MarkdownEditor
        initialData={INITIAL_DATA}
        isEditMode
        draftMetadata={{ primaryCategoryId: 'updated-category' }}
      />
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /save/i })).toBeEnabled()
    );
    fireEvent.change(screen.getByLabelText('Slug'), {
      target: { value: 'my/permalink' },
    });
    fireEvent.change(screen.getByLabelText('Tags'), { target: { value: '' } });
    expect(
      JSON.parse(window.localStorage.getItem(EDIT_DRAFT_KEY) ?? 'null')
    ).toMatchObject({
      slug: 'my/permalink',
      slugManuallyEdited: true,
      tags: [],
      draftMetadata: { primaryCategoryId: 'updated-category' },
    });
    unmount();

    render(<MarkdownEditor initialData={INITIAL_DATA} isEditMode />);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /save/i })).toBeEnabled()
    );
    expect(screen.getByLabelText('Slug')).toHaveValue('my/permalink');
    expect(screen.getByLabelText('Tags')).toHaveValue('');
    expect(
      JSON.parse(window.localStorage.getItem(EDIT_DRAFT_KEY) ?? 'null')
        .draftMetadata
    ).toEqual({ primaryCategoryId: 'updated-category' });
  });

  it('continues deriving automatic slugs after a draft is restored', async () => {
    window.localStorage.setItem(
      CREATE_DRAFT_KEY,
      JSON.stringify({
        ...INITIAL_DATA,
        slug: 'old/automatic-path',
        slugManuallyEdited: false,
      })
    );
    render(<MarkdownEditor slugStrategy={({ title }) => ['new', title]} />);
    await waitFor(() =>
      expect(screen.getByLabelText('Slug')).toHaveValue(
        'new/story-driven-editor'
      )
    );
  });

  it('only restores the active edit draft when the stored scope matches', async () => {
    window.localStorage.setItem(
      EDIT_DRAFT_KEY,
      JSON.stringify({
        content: {
          blocks: [
            {
              id: 'draft-a-heading',
              type: 'header',
              data: {
                level: 1,
                text: 'Entry A Draft',
              },
            },
          ],
          time: 101,
          version: '2.31.0',
        },
        description: 'Draft A description',
        slug: 'entry-a-draft',
        status: 'published',
        scope: 'vault-entry:a',
        tags: ['a'],
        title: 'Entry A Draft',
      } as MarkdownEditorInitialData & { scope: string })
    );

    const { unmount } = render(
      <MarkdownEditor
        draftStorageScope="vault-entry:a"
        initialData={INITIAL_DATA}
        isEditMode
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Slug')).toHaveValue('entry-a-draft');
      expect(screen.getByLabelText('Description')).toHaveValue(
        'Draft A description'
      );
      expect(screen.getByLabelText('Tags')).toHaveValue('a');
    });

    unmount();

    render(
      <MarkdownEditor
        draftStorageScope="vault-entry:b"
        initialData={INITIAL_DATA}
        isEditMode
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Slug')).toHaveValue('existing-slug');
      expect(screen.getByLabelText('Description')).toHaveValue(
        'Existing description'
      );
      expect(screen.getByLabelText('Tags')).toHaveValue('ref, story');
    });
  });

  it('overwrites the single edit draft slot when another scoped entry is edited', async () => {
    const { unmount } = render(
      <MarkdownEditor
        draftStorageScope="vault-entry:a"
        initialData={INITIAL_DATA}
        isEditMode
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Description')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Draft A description' },
    });

    await waitFor(() => {
      const storedDraft = JSON.parse(
        window.localStorage.getItem(EDIT_DRAFT_KEY) ?? 'null'
      ) as (MarkdownEditorInitialData & { scope?: string }) | null;

      expect(storedDraft?.description).toBe('Draft A description');
      expect(storedDraft?.scope).toBe('vault-entry:a');
    });

    unmount();

    render(
      <MarkdownEditor
        draftStorageScope="vault-entry:b"
        initialData={INITIAL_DATA}
        isEditMode
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Description')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Draft B description' },
    });

    await waitFor(() => {
      const storedDraft = JSON.parse(
        window.localStorage.getItem(EDIT_DRAFT_KEY) ?? 'null'
      ) as (MarkdownEditorInitialData & { scope?: string }) | null;

      expect(storedDraft?.description).toBe('Draft B description');
      expect(storedDraft?.scope).toBe('vault-entry:b');
    });
  });

  it('destroys the live editor instance before React disconnects the holder', async () => {
    const { unmount } = render(<MarkdownEditor initialData={INITIAL_DATA} />);

    await waitFor(() => {
      expect(screen.getByTestId('markdown-editor')).toBeInTheDocument();
      expect(MockEditorJs.instances).toHaveLength(1);
    });

    unmount();

    expect(MockEditorJs.destroyConnectedStates).toEqual([true]);
  });

  it('saves edit-mode drafts to the edit localStorage key', async () => {
    render(<MarkdownEditor initialData={INITIAL_DATA} isEditMode />);

    await waitFor(() => {
      expect(screen.getByLabelText('Description')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Changed in edit mode' },
    });

    await waitFor(() => {
      const storedDraft = JSON.parse(
        window.localStorage.getItem(EDIT_DRAFT_KEY) ?? 'null'
      ) as MarkdownEditorInitialData | null;

      expect(storedDraft?.description).toBe('Changed in edit mode');
    });

    expect(window.localStorage.getItem(CREATE_DRAFT_KEY)).toBeNull();
  });

  it('clears and disables create-mode draft persistence after a successful submit', async () => {
    function SubmitHarness() {
      const [submitCount, setSubmitCount] = useState(0);

      return (
        <div>
          <div data-testid="submit-count">{submitCount}</div>
          <MarkdownEditor
            initialData={INITIAL_DATA}
            onSuccess={() => {
              setSubmitCount((currentCount) => currentCount + 1);
            }}
          />
        </div>
      );
    }

    render(<SubmitHarness />);

    await waitFor(() => {
      expect(screen.getByLabelText('Description')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Draft before submit' },
    });

    await waitFor(() => {
      const storedDraft = JSON.parse(
        window.localStorage.getItem(CREATE_DRAFT_KEY) ?? 'null'
      ) as MarkdownEditorInitialData | null;

      expect(storedDraft?.description).toBe('Draft before submit');
    });

    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => {
      expect(screen.getByTestId('submit-count')).toHaveTextContent('1');
      expect(window.localStorage.getItem(CREATE_DRAFT_KEY)).toBeNull();
    });
  });
});
