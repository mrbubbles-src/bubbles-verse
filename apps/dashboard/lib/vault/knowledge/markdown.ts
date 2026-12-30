import 'server-only';

import type { MarkdownNode } from '@bubbles/markdown-editor/import';

import {
  convertParsedMarkdown,
  parseMarkdownForImport,
} from '@bubbles/markdown-editor/import';
import { z } from 'zod';

import { vaultEntryEditorContentSchema } from '../editor-content';
import { KnowledgeError } from './database';

export const maxDocumentBytes = 32768;
export const maxSectionBytes = 8192;

function invalid(): never {
  throw new KnowledgeError('invalid');
}

function inspect(node: MarkdownNode, depth = 0) {
  if (depth > 16) invalid();
  switch (node.type) {
    case 'html':
    case 'image':
    case 'imageReference':
    case 'definition':
    case 'footnoteDefinition':
    case 'footnoteReference':
    case 'linkReference':
      return invalid();
    case 'code':
      if (node.meta || (node.lang && !/^[a-z0-9_+.#-]{1,32}$/i.test(node.lang)))
        invalid();
      break;
    case 'heading':
      if (node.depth > 3 || !node.children.length) invalid();
      break;
    case 'link': {
      const url = URL.parse(node.url);
      if (
        node.title ||
        !url ||
        url.protocol !== 'https:' ||
        url.username ||
        url.password
      )
        invalid();
      break;
    }
  }
  if ('children' in node)
    for (const child of node.children) inspect(child, depth + 1);
}

function label(node: MarkdownNode): string {
  if ('value' in node) return node.value;
  return 'children' in node ? node.children.map(label).join('') : '';
}

type Span = {
  id: string;
  title: string;
  level: number;
  start: number;
  end: number;
  firstBlock: number;
  afterBlock: number;
};

function parse(text: string) {
  if (
    !text.trim() ||
    Buffer.byteLength(text) > maxDocumentBytes ||
    /[^\P{Cc}\t\n]/u.test(text)
  )
    invalid();
  const tree = parseMarkdownForImport(text);
  if (!tree.children.length || tree.children.length > 256) invalid();
  inspect(tree);
  const sections: Span[] = [];
  for (const [index, node] of tree.children.entries()) {
    if (index !== 0 && node.type !== 'heading') continue;
    const start = node.position?.start.offset;
    if (start === undefined || sections.length >= 64) invalid();
    const previous = sections.at(-1);
    if (previous) {
      previous.end = start;
      previous.afterBlock = index;
    }
    const title = node.type === 'heading' ? label(node).trim() : '';
    if (node.type === 'heading' && (!title || title.length > 160)) invalid();
    sections.push({
      id: 's' + (sections.length + 1),
      title,
      level: node.type === 'heading' ? node.depth : 0,
      start,
      end: text.length,
      firstBlock: index,
      afterBlock: tree.children.length,
    });
  }
  for (const section of sections) {
    if (
      Buffer.byteLength(text.slice(section.start, section.end).trimEnd()) >
      maxSectionBytes
    )
      invalid();
  }
  return { tree, sections };
}

export function outline(text: string) {
  return parse(text).sections.map(({ id, title, level }) => ({
    id,
    title,
    level,
  }));
}

export function sectionText(text: string, sectionId: string) {
  const section = parse(text).sections.find((entry) => entry.id === sectionId);
  if (!section) throw new KnowledgeError('not_found');
  return text.slice(section.start, section.end).trimEnd();
}

/** Accept Markdown only. Never take arbitrary EditorJS metadata or evaluated MDX from an agent. */
export function importDocument(markdown: string) {
  const text = markdown
    .replace(/\r\n?/g, '\n')
    .replace(/^(?:[ \t]*\n)+/, '')
    .trimEnd();
  const { tree } = parse(text);
  const result = convertParsedMarkdown(tree);
  if (
    result.warnings.length ||
    result.stats.imagePlaceholders ||
    result.stats.unsupportedElements.length ||
    result.data.blocks.length !== tree.children.length
  )
    invalid();
  // Match persistence semantics for absent optional fields such as code filenames.
  const converted = vaultEntryEditorContentSchema.safeParse(
    JSON.parse(JSON.stringify(result.data))
  );
  if (!converted.success) invalid();
  return { serializedContent: text, editorContent: converted.data };
}

type StoredDocument = { serializedContent: string; editorContent: unknown };

/** Preserve the original editor blocks outside the approved, revision-bound section. */
export function replaceSection(
  source: StoredDocument,
  sectionId: string,
  replacement: string
) {
  const { serializedContent: text } = source;
  const before = parse(text);
  const section = before.sections.find((entry) => entry.id === sectionId);
  if (!section) throw new KnowledgeError('not_found');
  const current = vaultEntryEditorContentSchema.safeParse(source.editorContent);
  if (
    !current.success ||
    current.data.blocks.length !== before.tree.children.length
  )
    invalid();
  const next = importDocument(replacement);
  const prefix = text.slice(0, section.start);
  const suffix = text.slice(section.end);
  const combined =
    prefix + next.serializedContent + (suffix ? '\n\n' + suffix : '');
  const after = parse(combined);
  const blocks = [
    ...current.data.blocks.slice(0, section.firstBlock),
    ...next.editorContent.blocks,
    ...current.data.blocks.slice(section.afterBlock),
  ];
  // An unclosed fence, for example, must not swallow a following section.
  const first = after.sections.find((part) => part.start === prefix.length);
  const nextStart = combined.length - suffix.length;
  if (
    first?.level !== section.level ||
    blocks.length !== after.tree.children.length ||
    (suffix && !after.sections.some((part) => part.start === nextStart))
  )
    invalid();
  return {
    serializedContent: combined,
    editorContent: { ...current.data, blocks },
  };
}

const shortText = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^\P{Cc}+$/u);

export const articleFields = {
  title: shortText(200),
  description: shortText(480),
  markdown: z.string().min(1).max(maxDocumentBytes),
  tags: z.array(shortText(48)).max(12).default([]),
};
