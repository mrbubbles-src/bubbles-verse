import type { ReactNode } from 'react';

import { createElement } from 'react';

import { decodeHTMLStrict } from 'entities/decode';

import { MarkdownLink } from '../components/markdown-link';

/**
 * Render EditorJS line breaks before decoding text so escaped tags stay literal.
 * The returned nodes work for plain checklist labels and their link text.
 */
function renderChecklistText(text: string): ReactNode[] {
  return text
    .split(/(<br\s*\/?>)/gi)
    .map((part, index) =>
      index % 2 === 1
        ? createElement('br', { key: index })
        : decodeHTMLStrict(part)
    );
}

/**
 * Replace serialized anchor tags inside checklist text with `MarkdownLink`
 * elements so checklist content keeps the reference link behavior.
 *
 * @param text - Checklist HTML text containing zero or more anchor tags.
 * @returns Mixed text and React nodes ready for checklist rendering.
 */
export function replaceChecklistLinksWithMarkdownLinks(
  text: string
): ReactNode[] {
  const parts: ReactNode[] = [];
  const linkRegex = /<a\s+href=["']([^"']+)["']>(.*?)<\/a>/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(text)) !== null) {
    const [fullMatch, href = '', content = ''] = match;
    const index = match.index;

    if (lastIndex < index) {
      parts.push(renderChecklistText(text.slice(lastIndex, index)));
    }

    parts.push(
      createElement(
        MarkdownLink,
        { key: index, href: decodeHTMLStrict(href) },
        renderChecklistText(content)
      )
    );
    lastIndex = index + fullMatch.length;
  }

  if (lastIndex < text.length) {
    parts.push(renderChecklistText(text.slice(lastIndex)));
  }

  return parts;
}
