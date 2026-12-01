import type { ChecklistItem } from '../types/checklist';

export type StoredValue =
  | string
  | number
  | boolean
  | null
  | StoredValue[]
  | { [key: string]: StoredValue };

type StoredProps = Record<string, string | number | boolean | ChecklistItem[]>;

const inlineClasses = new Set([
  'inline-code',
  'cdx-annotation',
  'editorjs-inline-hotkey',
  'topic-anchor-target',
  'contains-task-list',
  'task-list-item',
  'footnotes',
  'sr-only',
]);

/** Accept navigable web URLs, fragment links and ordinary relative paths in stored content. */
export function isSafeMarkdownUrl(value: string, media = false): boolean {
  if (
    !value.trim() ||
    Array.from(value).some((character) => character.charCodeAt(0) < 32) ||
    value.includes('\\') ||
    value.trimStart().startsWith('//')
  )
    return false;
  try {
    const { protocol } = new URL(value, 'https://markdown.invalid/');
    return (
      protocol === 'https:' ||
      protocol === 'http:' ||
      (!media && (protocol === 'mailto:' || protocol === 'tel:'))
    );
  } catch {
    return false;
  }
}

/** Copy only the text, checked state and nested rows consumed by the checklist renderer. */
function readChecklist(items: StoredValue | undefined): ChecklistItem[] {
  if (!Array.isArray(items)) throw new Error('Invalid checklist items.');
  return items.map((item) => {
    if (
      !item ||
      typeof item !== 'object' ||
      Array.isArray(item) ||
      typeof item.content !== 'string'
    )
      throw new Error('Invalid checklist row.');
    const { content, meta } = item;
    return {
      content,
      meta: {
        checked:
          !!meta &&
          typeof meta === 'object' &&
          !Array.isArray(meta) &&
          meta.checked === true,
      },
      items: item.items == null ? [] : readChecklist(item.items),
    };
  });
}

/** Read the explicit prop contract for each supported tag from literal input data. */
export function getStoredComponentProps(
  name: string,
  attributes: Map<string, StoredValue>
): StoredProps {
  const props: StoredProps = {};
  const stringProp = (key: string) => {
    const value = attributes.get(key);
    if (typeof value === 'string') props[key] = value;
  };
  const urlProp = (key: string, media: boolean) => {
    const value = attributes.get(key);
    if (typeof value === 'string' && isSafeMarkdownUrl(value, media))
      props[key] = value;
  };
  const numberProp = (key: string) => {
    const value = attributes.get(key);
    if (typeof value !== 'string' && typeof value !== 'number') return;
    const number = Number(value);
    if (Number.isSafeInteger(number) && number >= 0) props[key] = number;
  };

  switch (name) {
    case 'MarkdownChecklist':
    case 'VaultChecklist':
      props.items = readChecklist(attributes.get('items'));
      break;
    case 'MarkdownCodeBlock':
    case 'VaultCodeBlock':
      props.code = '';
      for (const key of ['code', 'language', 'filename']) stringProp(key);
      break;
    case 'MarkdownAlerts':
    case 'VaultAlerts': {
      const type = attributes.get('type');
      if (
        typeof type === 'string' &&
        ['success', 'info', 'warning', 'danger'].includes(type)
      )
        props.type = type;
      break;
    }
    case 'MarkdownToggle':
    case 'VaultDetailsToggle':
      stringProp('text');
      break;
    case 'MarkdownEmbed':
    case 'VaultEmbed':
      stringProp('embed');
      stringProp('caption');
      break;
    case 'MarkdownImage':
    case 'VaultImage': {
      urlProp('url', true);
      const publicId = attributes.get('public_id');
      if (typeof publicId === 'string' && /^[\w./ -]+$/u.test(publicId))
        props.public_id = publicId;
      stringProp('caption');
      stringProp('original_filename');
      numberProp('width');
      numberProp('height');
      break;
    }
    case 'MarkdownLink':
    case 'VaultLink':
    case 'a':
      urlProp('href', false);
      stringProp('title');
      break;
    case 'img':
      urlProp('src', true);
      stringProp('alt');
      stringProp('title');
      numberProp('width');
      numberProp('height');
      break;
    case 'input':
      props.type = 'checkbox';
      props.disabled = true;
      props.checked = attributes.get('checked') === true;
      break;
    case 'ol':
      numberProp('start');
      break;
    case 'td':
    case 'th': {
      const align = attributes.get('align');
      if (
        typeof align === 'string' &&
        ['left', 'center', 'right'].includes(align)
      )
        props.align = align;
      break;
    }
  }

  if (/^[a-z][a-z0-9]*$/u.test(name)) {
    for (const key of ['id', 'data-block-id', 'data-title', 'data-text'])
      stringProp(key);
    const classes = attributes.get('className') ?? attributes.get('class');
    const tokens =
      typeof classes === 'string'
        ? classes.split(/\s+/u)
        : Array.isArray(classes)
          ? classes
          : [];
    const safeClasses = tokens.filter(
      (token) => typeof token === 'string' && inlineClasses.has(token)
    );
    if (safeClasses.length) props.className = safeClasses.join(' ');
  }

  return props;
}
