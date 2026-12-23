import type { ClassValue } from 'clsx';

import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { TEditorJsListItem } from '@/types/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const transformAvatar = (src: string) => {
  return src.replace(
    '/upload/',
    '/upload/c_fill,g_face,w_160,h_160,q_auto,f_auto/'
  );
};

const escapeHtmlAttr = (value: string): string => {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
};

export const replaceLinksWithVaultLinks = (text: string): string => {
  return text.replace(
    /<a\s+href=["']([^"']+)["']>(.*?)<\/a>/g,
    (_, href, content) =>
      `<VaultLink href="${escapeHtmlAttr(href)}">${content}</VaultLink>`
  );
};

export const renderListItems = (
  items: TEditorJsListItem[],
  style: 'ordered' | 'unordered' | 'checklist',
  depth = 0
): string => {
  return items
    .map((item, idx) => {
      let bullet: string;
      if (style === 'ordered') {
        bullet = `${idx + 1}.`;
      } else if (style === 'unordered') {
        bullet = '-';
      } else {
        const checked = item.meta?.checked ?? false;
        bullet = checked ? '- [x]' : '- [ ]';
      }
      const content = replaceLinksWithVaultLinks(item.content);

      const indentPerLevel = 4;
      const prefix = ' '.repeat(indentPerLevel * depth);
      const line = `${prefix}${bullet} ${content}`;

      const children =
        item.items && item.items.length
          ? `\n${renderListItems(item.items, style, depth + 1)}`
          : '';

      return `${line}${children}`;
    })
    .join('\n');
};
