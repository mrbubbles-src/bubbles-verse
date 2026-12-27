'use client';

import type EditorJS from '@editorjs/editorjs';
import type { OutputData } from '@editorjs/editorjs';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { useLanguage } from '@bubbles/ui/components/language-provider';

import type { MarkdownEditorProps } from '../types/editor';
import messages from '../i18n/editorjs-de.json';
import {
  buildEditorTools,
  loadEditorToolRegistry,
  resolveDefaultBlock,
  resolvePluginKeys,
} from '../lib/editor-tools';
import { loadEditorJs } from '../lib/load-editorjs';

type EditorOptions = Pick<
  MarkdownEditorProps,
  | 'autofocus'
  | 'imageUploader'
  | 'draftStorage'
  | 'onChange'
  | 'onReady'
  | 'placeholder'
  | 'plugins'
  | 'readOnly'
> & {
  initial: OutputData;
  hydrated: boolean;
};

type DocumentSnapshot = {
  source: OutputData;
  content: OutputData;
};

/** Own one EditorJS holder. Ignore stale saves and serialize document replacements for this session. */
export function useEditorInstance({
  autofocus,
  draftStorage,
  hydrated,
  initial,
  imageUploader,
  onChange,
  onReady,
  placeholder,
  plugins,
  readOnly,
}: EditorOptions) {
  const language = useLanguage();
  const holderRef = useRef<HTMLDivElement>(null);
  const editorScrollRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<EditorJS | null>(null);
  const teardown = useRef<Promise<void> | null>(null);
  const pendingRender = useRef<Promise<void> | null>(null);
  const revision = useRef(0);
  const current = useRef({ source: initial, content: initial });
  const [snapshot, setSnapshot] = useState<DocumentSnapshot | null>(null);
  const callbacks = useRef({ onChange, onReady, plugins });
  const pluginSignature = resolvePluginKeys(plugins).join('|');

  useLayoutEffect(() => {
    callbacks.current = { onChange, onReady, plugins };
  }, [onChange, onReady, plugins]);

  useLayoutEffect(() => {
    revision.current++;
    current.current = { source: initial, content: initial };
    const editor = editorRef.current;
    if (!editor) return;
    let cancelled = false;
    const queue = pendingRender.current ?? editor.isReady;
    pendingRender.current = queue
      .then(async () => {
        if (cancelled || editor !== editorRef.current) return;
        await editor.render(initial);
        if (!cancelled && editor === editorRef.current)
          setSnapshot(current.current);
      })
      .catch(() => {
        /* The next document can still replace a failed render. */
      });
    return () => {
      cancelled = true;
    };
  }, [initial]);

  useLayoutEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    let ready = false;
    let instance: EditorJS | undefined;

    const holder = holderRef.current;
    let pendingInput = false;

    async function capture(save: () => Promise<OutputData>) {
      if (cancelled) return;
      const request = ++revision.current;
      try {
        const output = await save();
        if (cancelled || revision.current !== request) return;
        pendingInput = false;
        const previous = current.current;
        const scroll = editorScrollRef.current;
        if (scroll && output.blocks.length > previous.content.blocks.length)
          scroll.scrollTop = scroll.scrollHeight;
        current.current = { source: previous.source, content: output };
        setSnapshot(current.current);
        callbacks.current.onChange?.(output);
      } catch {
        // A transient save failure must not discard the last successful preview.
      }
    }

    // EditorJS batches changes. Capture a final edit before a link can unmount this holder.
    function markInput() {
      pendingInput = true;
    }
    function flush(event: FocusEvent) {
      const editor = instance;
      if (
        !editor ||
        !pendingInput ||
        (event.relatedTarget instanceof Node &&
          holder?.contains(event.relatedTarget))
      )
        return;
      void capture(() => editor.save());
    }

    /** Initialize only after the previous instance released this holder. */
    async function initialize() {
      await teardown.current;
      if (cancelled) return;
      const keys = resolvePluginKeys(callbacks.current.plugins);
      const [Editor, registry] = await Promise.all([
        loadEditorJs(),
        loadEditorToolRegistry(keys),
      ]);
      if (cancelled || !holderRef.current) return;
      const start = current.current;
      const editor = new Editor({
        autofocus,
        data: start.content,
        defaultBlock: resolveDefaultBlock(keys),
        holder: holderRef.current,
        placeholder,
        readOnly,
        tools: buildEditorTools(keys, registry, imageUploader, language),
        i18n: language === 'de' ? { messages } : undefined,
        onReady() {
          ready = true;
          if (cancelled) return;
          if (start === current.current) setSnapshot(start);
          callbacks.current.onReady?.(editor);
        },
        onChange: (api) => capture(() => api.saver.save()),
      });
      instance = editor;
      editorRef.current = editor;
    }

    if (draftStorage && !readOnly) {
      holder?.addEventListener('input', markInput, true);
      holder?.addEventListener('focusout', flush, true);
    }
    void initialize();
    return () => {
      cancelled = true;
      holder?.removeEventListener('input', markInput, true);
      holder?.removeEventListener('focusout', flush, true);
      const editor = instance;
      if (!editor) return;
      editorRef.current = null;
      pendingRender.current = null;
      setSnapshot(null);
      // A ready instance needs its connected holder during destroy. A loading instance must settle first.
      if (ready) {
        try {
          editor.destroy();
        } catch {
          /* The holder may already be detached. */
        }
        teardown.current = null;
      } else {
        teardown.current = editor.isReady
          .then(() => editor.destroy())
          .catch(() => {});
      }
    };
  }, [
    autofocus,
    draftStorage,
    hydrated,
    imageUploader,
    language,
    placeholder,
    pluginSignature,
    readOnly,
  ]);

  const editorOutput = useCallback(async () => {
    const editor = editorRef.current;
    const document = current.current;
    if (!editor) return document.content;
    try {
      const data = await editor.save();
      if (
        editor === editorRef.current &&
        current.current.source === document.source
      )
        return data;
    } catch {
      if (
        editor === editorRef.current &&
        current.current.source === document.source
      )
        return current.current.content;
    }
  }, []);

  /** Replace the current document only if the editor that started the import still owns it. */
  const importMarkdown = async (data: OutputData) => {
    const editor = editorRef.current;
    const source = current.current.source;
    if (!editor || readOnly) throw new Error('Editor unavailable');
    await (pendingRender.current ?? editor.isReady);
    if (editor !== editorRef.current || source !== current.current.source)
      throw new Error('Document changed');
    revision.current++;
    await editor.blocks.render(data);
    if (editor !== editorRef.current || source !== current.current.source)
      return;
    current.current = { source, content: data };
    setSnapshot(current.current);
    callbacks.current.onChange?.(data);
  };

  const editorReady = snapshot?.source === initial;
  return {
    holderRef,
    editorScrollRef,
    editorOutput,
    importMarkdown,
    editorReady,
    editorContent: editorReady ? snapshot.content : initial,
  };
}
