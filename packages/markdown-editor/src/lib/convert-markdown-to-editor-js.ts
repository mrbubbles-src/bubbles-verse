import type { OutputData } from '@editorjs/editorjs';
import type { ListItem, PhrasingContent } from 'mdast';

import { escapeAttribute, escapeText } from 'entities/escape';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

import type { EditorBlock, EditorJsListItem } from '../types/serializer';

type ReportSkipped = (type: string, context?: string) => void;

/**
 * Conversion details returned after parsing Markdown into EditorJS blocks.
 *
 * The modal uses this to show authors how much content was imported and which
 * elements still need manual follow-up, such as image uploads.
 */
export type ConversionResult = {
  data: OutputData;
  warnings: string[];
  stats: {
    totalBlocks: number;
    imagePlaceholders: number;
    unsupportedElements: string[];
  };
};

/**
 * Generate a short block id compatible with the reference import flow.
 *
 * The imported payload must include stable block ids so the shared preview and
 * scroll-sync code can keep working immediately after replacement.
 *
 * @returns Ten-character block id.
 */
function generateBlockId(): string {
  const characters = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';

  for (let index = 0; index < 10; index += 1) {
    id += characters.charAt(Math.floor(Math.random() * characters.length));
  }

  return id;
}

/**
 * Escape HTML-sensitive code content before handing it to EditorJS.
 *
 * Curly braces are intentionally left alone because the downstream MDX
 * serializer already handles them at the package security boundary.
 *
 * @param text - Raw inline code text from mdast.
 * @returns HTML-safe string.
 */
function escapeHtmlForCode(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Read optional filename metadata from fenced code blocks.
 *
 * @param meta - Raw mdast code metadata, e.g. `filename="app/layout.tsx"`.
 * @returns Filename value when present.
 */
function extractCodeFilename(meta?: string | null): string | undefined {
  if (!meta) {
    return undefined;
  }

  const filenameMatch = meta.match(/(?:^|\s)filename=(?:"([^"]+)"|(\S+))/);

  return filenameMatch?.[1] ?? filenameMatch?.[2];
}

/**
 * Convert inline mdast nodes to the HTML-like strings expected by EditorJS.
 *
 * @param nodes - Inline mdast nodes from headings, paragraphs, and tables.
 * @param reportSkipped - Records inline elements the editor cannot represent.
 * @returns Inline HTML string preserved for the existing serializer pipeline.
 */
function phrasingToHtml(
  nodes: PhrasingContent[],
  reportSkipped: ReportSkipped
): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return escapeText(node.value);
        case 'strong':
          return `<b>${phrasingToHtml(node.children, reportSkipped)}</b>`;
        case 'emphasis':
          return `<i>${phrasingToHtml(node.children, reportSkipped)}</i>`;
        case 'inlineCode':
          return `<code>${escapeHtmlForCode(node.value)}</code>`;
        case 'link':
          return `<a href="${escapeAttribute(node.url)}">${phrasingToHtml(node.children, reportSkipped)}</a>`;
        case 'break':
          return '<br />';
        case 'delete':
          return `<s>${phrasingToHtml(node.children, reportSkipped)}</s>`;
        default:
          reportSkipped(node.type, 'inline text');
          return '';
      }
    })
    .join('');
}

/**
 * Convert a single mdast list item into the nested EditorJS list structure.
 *
 * @param item - mdast list item.
 * @param isChecklist - Whether the parent list is a task list.
 * @param reportSkipped - Records unsupported children at every list depth.
 * @returns EditorJS list item shape expected by `@editorjs/list`.
 */
function convertListItem(
  item: ListItem,
  isChecklist: boolean,
  reportSkipped: ReportSkipped
): EditorJsListItem {
  let content = '';
  const nestedItems: EditorJsListItem[] = [];

  for (const child of item.children) {
    if (child.type === 'paragraph') {
      content += phrasingToHtml(child.children, reportSkipped);
      continue;
    }

    if (child.type === 'list') {
      for (const nestedItem of child.children) {
        nestedItems.push(
          convertListItem(nestedItem, isChecklist, reportSkipped)
        );
      }
    } else {
      reportSkipped(child.type, 'list items');
    }
  }

  if (!content.trim()) {
    content = '\u200B';
  }

  return {
    content,
    items: nestedItems,
    meta: isChecklist ? { checked: item.checked === true } : {},
  };
}

/**
 * Convert a Markdown string into EditorJS output matching the portal reference.
 *
 * The converter intentionally mirrors the reference implementation so imported
 * content flows through the existing serializer and preview stack unchanged.
 *
 * @param markdown - Raw Markdown or MDX-like text selected by the author.
 * @returns Converted EditorJS payload plus preview stats and warnings.
 */
export function convertMarkdownToEditorJs(markdown: string): ConversionResult {
  const warnings: string[] = [];
  const unsupportedElements = new Set<string>();
  let imagePlaceholders = 0;

  /** Include each skipped element type and context once in the import preview. */
  const reportSkipped: ReportSkipped = (type, context) => {
    unsupportedElements.add(type);
    const location = context ? ` in ${context}` : '';
    const warning = `Unsupported element type "${type}"${location} was skipped.`;
    if (!warnings.includes(warning)) {
      warnings.push(warning);
    }
  };

  const processor = unified().use(remarkParse).use(remarkGfm);
  const tree = processor.parse(markdown);
  const blocks: EditorBlock[] = [];

  for (const node of tree.children) {
    switch (node.type) {
      case 'heading': {
        blocks.push({
          id: generateBlockId(),
          type: 'header',
          data: {
            text: phrasingToHtml(node.children, reportSkipped),
            level: Math.min(node.depth, 3),
          },
        });
        break;
      }

      case 'paragraph': {
        const significantChildren = node.children.filter((child) => {
          return !(child.type === 'text' && !child.value.trim());
        });

        if (
          significantChildren.length === 1 &&
          significantChildren[0]?.type === 'image'
        ) {
          const image = significantChildren[0];
          imagePlaceholders += 1;
          warnings.push(
            `Image "${image.alt || image.url}" will be a placeholder. Please upload the actual image.`
          );
          blocks.push({
            id: generateBlockId(),
            type: 'image',
            data: {
              file: {
                url: '',
              },
              caption: image.alt || '',
            },
          });
          break;
        }

        const text = phrasingToHtml(node.children, reportSkipped);
        if (!text.trim()) {
          break;
        }

        blocks.push({
          id: generateBlockId(),
          type: 'paragraph',
          data: {
            text,
          },
        });
        break;
      }

      case 'list': {
        const isChecklist = node.children.some((item) => {
          return item.checked !== null && item.checked !== undefined;
        });
        const style: 'ordered' | 'unordered' | 'checklist' = isChecklist
          ? 'checklist'
          : node.ordered
            ? 'ordered'
            : 'unordered';

        blocks.push({
          id: generateBlockId(),
          type: 'list',
          data: {
            style,
            items: node.children.map((item) =>
              convertListItem(item, isChecklist, reportSkipped)
            ),
          },
        });
        break;
      }

      case 'code': {
        const filename = extractCodeFilename(node.meta);

        blocks.push({
          id: generateBlockId(),
          type: 'code',
          data: {
            code: node.value,
            filename,
            language: node.lang || 'plaintext',
          },
        });
        break;
      }

      case 'blockquote': {
        const textParts: string[] = [];

        for (const child of node.children) {
          if (child.type === 'paragraph') {
            textParts.push(phrasingToHtml(child.children, reportSkipped));
          } else {
            reportSkipped(child.type, 'blockquotes');
          }
        }

        blocks.push({
          id: generateBlockId(),
          type: 'quote',
          data: {
            text: textParts.join('\n'),
            caption: '',
          },
        });
        break;
      }

      case 'thematicBreak':
        blocks.push({
          id: generateBlockId(),
          type: 'delimiter',
          data: {
            style: 'line',
            lineWidth: 100,
            lineThickness: 2,
          },
        });
        break;

      case 'table': {
        blocks.push({
          id: generateBlockId(),
          type: 'table',
          data: {
            withHeadings: true,
            content: node.children.map((row) =>
              row.children.map((cell) =>
                phrasingToHtml(cell.children, reportSkipped)
              )
            ),
          },
        });
        break;
      }

      case 'image': {
        imagePlaceholders += 1;
        warnings.push(
          `Image "${node.alt || node.url}" will be a placeholder. Please upload the actual image.`
        );
        blocks.push({
          id: generateBlockId(),
          type: 'image',
          data: {
            file: {
              url: '',
            },
            caption: node.alt || '',
          },
        });
        break;
      }

      case 'html': {
        if (!node.value.trim()) {
          break;
        }

        blocks.push({
          id: generateBlockId(),
          type: 'code',
          data: {
            code: node.value.trim(),
            language: 'html',
          },
        });

        if (
          !warnings.includes('HTML blocks have been converted to code blocks.')
        ) {
          warnings.push('HTML blocks have been converted to code blocks.');
        }
        break;
      }

      default:
        reportSkipped(node.type);
    }
  }

  return {
    data: {
      time: Date.now(),
      blocks: blocks.map((block) => ({
        ...block,
        tunes: { markdownImport: { literalText: true } },
      })),
      version: '2.31.0',
    },
    warnings,
    stats: {
      totalBlocks: blocks.length,
      imagePlaceholders,
      unsupportedElements: [...unsupportedElements],
    },
  };
}
