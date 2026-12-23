'use client';

import type { OutputData } from '@editorjs/editorjs';
import type { RefObject } from 'react';

import { useMemo, useRef } from 'react';

import {
  previewComponents,
  renderStoredMarkdown,
} from '@bubbles/markdown-renderer/preview';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';

import { useScrollSync } from '../hooks/use-scroll-sync';
import { useCopy } from '../i18n/client';
import { serializeToMdx } from '../lib/serialize-to-mdx';

type PreviewPaneProps = {
  editorContent: OutputData | null;
  editorHolderRef: RefObject<HTMLDivElement | null>;
  editorScrollRef: RefObject<HTMLDivElement | null>;
};

const EMPTY_EDITOR_OUTPUT: OutputData = {
  blocks: [],
  time: 0,
  version: '2.31.0',
};

/**
 * Render the live MDX preview alongside the EditorJS authoring pane.
 *
 * The preview uses the shared serializer plus `@bubbles/markdown-renderer`
 * so package consumers get the same runtime pipeline in every app surface.
 *
 * @param props - Current editor state and DOM refs used for scroll sync.
 * @returns Split-pane preview card.
 */
export function PreviewPane({
  editorContent,
  editorHolderRef,
  editorScrollRef,
}: PreviewPaneProps) {
  const { t } = useCopy();

  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const effectiveContent = editorContent ?? EMPTY_EDITOR_OUTPUT;
  const blockIds = useMemo(
    () =>
      effectiveContent.blocks
        .map((block) => block.id)
        .filter((id): id is string => typeof id === 'string' && id.length > 0),
    [effectiveContent.blocks]
  );
  const mdxContent = useMemo(
    () => serializeToMdx(effectiveContent),
    [effectiveContent]
  );
  const preview = useMemo(() => {
    try {
      return {
        content: renderStoredMarkdown(mdxContent, previewComponents),
        error: null,
      };
    } catch (error) {
      return {
        content: null,
        error:
          error instanceof Error
            ? error.message
            : t('Invalid markdown content.'),
      };
    }
  }, [mdxContent, t]);

  useScrollSync({
    editorScrollRef,
    previewScrollRef,
    editorHolderRef,
    blockIds,
    enabled: blockIds.length > 0 && preview.error === null,
    direction: 'bidirectional',
    contentVersion: mdxContent,
    anchorRatio: 0.35,
  });

  return (
    <Card className="markdown-editor-preview-card min-h-[60dvh]">
      <CardHeader>
        <CardTitle>{t('Live preview')}</CardTitle>
        <CardDescription>
          {t('Rendered from the current editor content.')}
        </CardDescription>
      </CardHeader>
      <CardContent
        ref={previewScrollRef}
        className="markdown-editor-preview-scroll max-h-[60dvh] overflow-y-auto overscroll-contain"
        data-testid="markdown-editor-preview">
        <div className="markdown-editor-preview-content">
          {preview.error === null ? (
            preview.content
          ) : (
            <section data-state="error" role="status">
              <p>
                {t('Failed to render markdown preview: {0}', preview.error)}
              </p>
            </section>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
