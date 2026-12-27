'use client';

import { useMemo } from 'react';

import { useHydrated } from '@bubbles/ui/hooks/use-hydrated';
import { cn } from '@bubbles/ui/lib/utils';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';

import type { MarkdownEditorProps } from '../types/editor';
import { useEditorInstance } from '../hooks/use-editor-instance';
import { useCopy } from '../i18n/client';
import { loadCreateDraft, loadEditDraft } from '../lib/draft-storage';
import {
  normalizeInitialEditorData,
  normalizeInitialFormData,
} from '../lib/editor-content';
import { EditorForm } from './editor-form';
import { ImportMarkdownModal } from './import-markdown-modal';
import { PreviewPane } from './preview-pane';

/**
 * Shared EditorJS wrapper for markdown authoring surfaces.
 *
 * Render this client component in apps that need the shared EditorJS setup with
 * the full reference toolset or a subset chosen via `plugins`.
 *
 * @param props - Editor wrapper props and optional tool subset.
 * @returns Holder element used by EditorJS.
 */
export function MarkdownEditor(props: MarkdownEditorProps) {
  const identity = `${props.isEditMode ? 'edit' : 'create'}:${props.draftStorageScope ?? ''}`;
  return <EditorSession key={identity} {...props} />;
}

/** Restore the matching draft after hydration and keep the preview, editor and metadata in one session. */
function EditorSession({
  autofocus = true,
  className,
  draftMetadata,
  draftStorage,
  draftStorageScope,
  imageUploader,
  initialData,
  isEditMode = false,
  onChange,
  onReady,
  onSuccess,
  placeholder,
  plugins,
  readOnly = false,
  renderForm,
  slugPrefix,
  existingSlug,
  tagSuggestions,
  slugStrategy,
  slugStrategyContext,
}: MarkdownEditorProps) {
  const { t } = useCopy();

  const hydrated = useHydrated();
  const draft = useMemo(() => {
    if (!hydrated || readOnly) return null;
    if (draftStorage) return draftStorage.load();
    return isEditMode
      ? loadEditDraft(draftStorageScope)
      : loadCreateDraft(draftStorageScope);
  }, [draftStorage, draftStorageScope, hydrated, isEditMode, readOnly]);
  const source = draft ?? initialData;
  const initial = useMemo(() => normalizeInitialEditorData(source), [source]);
  const normalizedInitialFormData = useMemo(
    () => normalizeInitialFormData(source),
    [source]
  );
  const {
    holderRef,
    editorScrollRef,
    editorOutput,
    editorContent,
    editorReady,
    importMarkdown,
  } = useEditorInstance({
    initial,
    draftStorage,
    hydrated,
    autofocus,
    imageUploader,
    onReady,
    onChange,
    placeholder: placeholder ?? t('Start writing here…'),
    plugins,
    readOnly,
  });

  return (
    <section className="markdown-editor-shell grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Card className="markdown-editor-pane min-h-[60dvh]">
        <CardHeader className="markdown-editor-pane__header flex flex-wrap items-center justify-between gap-3">
          <CardTitle>{t('Editor')}</CardTitle>
          {!readOnly && (
            <ImportMarkdownModal
              hasExistingContent={editorContent.blocks.length > 0}
              onImport={importMarkdown}
            />
          )}
        </CardHeader>
        <CardContent
          ref={editorScrollRef}
          className="markdown-editor-pane__content max-h-[60dvh] overflow-y-auto overscroll-contain">
          <div
            ref={holderRef}
            className={cn('markdown-editor-holder', className)}
            data-testid="markdown-editor"
          />
        </CardContent>
      </Card>
      <PreviewPane
        editorContent={editorContent}
        editorHolderRef={holderRef}
        editorScrollRef={editorScrollRef}
      />
      {readOnly || !hydrated ? null : renderForm ? (
        <div className="xl:col-span-2">
          {renderForm({
            editorOutput,
            editorContent,
            editorReady,
            initialData: normalizedInitialFormData,
            isEditMode,
          })}
        </div>
      ) : (
        <div className="xl:col-span-2">
          <EditorForm
            draftMetadata={draftMetadata}
            draftStorage={draftStorage}
            draftStorageScope={draftStorageScope}
            editorOutput={editorOutput}
            editorContent={editorContent}
            editorReady={editorReady}
            initialData={normalizedInitialFormData}
            isEditMode={isEditMode}
            onSuccess={onSuccess}
            slugPrefix={slugPrefix}
            existingSlug={existingSlug}
            tagSuggestions={tagSuggestions}
            slugStrategy={slugStrategy}
            slugStrategyContext={slugStrategyContext}
          />
        </div>
      )}
    </section>
  );
}
