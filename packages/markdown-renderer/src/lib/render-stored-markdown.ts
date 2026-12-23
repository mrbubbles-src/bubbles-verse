import type { RootContent } from 'hast';
import type { ReactNode } from 'react';

import { createElement, Fragment } from 'react';

import remarkGfm from 'remark-gfm';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';

import type { MdxRendererComponents } from '../types/mdx-components';
import type { StoredValue } from './stored-component-props';
import { previewComponents } from '../preview-components';
import { getStoredComponentProps } from './stored-component-props';

const processor = unified()
  .use(remarkParse)
  .use(remarkMdx)
  .use(remarkGfm)
  .use(remarkRehype, {
    passThrough: [
      'mdxJsxFlowElement',
      'mdxJsxTextElement',
      'mdxFlowExpression',
      'mdxTextExpression',
      'mdxjsEsm',
    ],
  });
const nativeTags = new Set(
  'a b blockquote br code del details div em h1 h2 h3 h4 h5 h6 hr i img input kbd li mark ol p pre s section small span strong sub summary sup table tbody td th thead tr u ul'.split(
    ' '
  )
);

const tableStructure = new Set(['table', 'thead', 'tbody', 'tr']);

const storedBlockComponents = new Set([
  'MarkdownAlerts',
  'VaultAlerts',
  'MarkdownChecklist',
  'VaultChecklist',
  'MarkdownCodeBlock',
  'VaultCodeBlock',
  'MarkdownEmbed',
  'VaultEmbed',
  'MarkdownImage',
  'VaultImage',
  'MarkdownToggle',
  'VaultDetailsToggle',
]);

/** A single registered extension can render a block. Within prose only known blocks split a paragraph. */
function isStoredBlock(
  node: RootContent,
  registry: MdxRendererComponents,
  standalone: boolean
) {
  return (
    (node.type === 'mdxJsxTextElement' || node.type === 'mdxJsxFlowElement') &&
    node.name !== null &&
    Object.hasOwn(registry, node.name) &&
    (storedBlockComponents.has(node.name) ||
      (standalone &&
        /^[A-Z][A-Za-z0-9]*$/u.test(node.name) &&
        node.name !== 'MarkdownLink' &&
        node.name !== 'VaultLink'))
  );
}

/** Convert a parsed Markdown node to React using trusted components and filtered literal props. */
function renderNode(
  node: RootContent,
  registry: MdxRendererComponents,
  key: number,
  literalText = false
): ReactNode {
  if (node.type === 'text') return node.value;
  if (node.type === 'mdxTextExpression' || node.type === 'mdxFlowExpression') {
    const statement = node.data?.estree?.body[0];
    if (
      literalText &&
      statement?.type === 'ExpressionStatement' &&
      statement.expression.type === 'Literal' &&
      typeof statement.expression.value === 'string'
    )
      return statement.expression.value;
    return '{' + node.value + '}';
  }
  if (
    node.type !== 'element' &&
    node.type !== 'mdxJsxTextElement' &&
    node.type !== 'mdxJsxFlowElement'
  )
    return null;

  if (
    node.type === 'element' &&
    node.tagName === 'p' &&
    node.children.some((child) =>
      isStoredBlock(child, registry, node.children.length === 1)
    )
  ) {
    const siblings: ReactNode[] = [];
    let inline: ReactNode[] = [];
    const flushParagraph = () => {
      if (!inline.length) return;
      siblings.push(
        createElement(registry.p ?? 'p', { key: siblings.length }, ...inline)
      );
      inline = [];
    };
    for (const child of node.children) {
      if (isStoredBlock(child, registry, node.children.length === 1)) {
        flushParagraph();
        siblings.push(
          renderNode(child, registry, siblings.length, literalText)
        );
      } else {
        inline.push(renderNode(child, registry, inline.length, literalText));
      }
    }
    flushParagraph();
    return createElement(Fragment, { key }, ...siblings);
  }

  const name = node.type === 'element' ? node.tagName : node.name;
  const importedText =
    literalText ||
    (node.type === 'mdxJsxFlowElement' &&
      name === 'div' &&
      node.attributes.some(
        (attribute) =>
          attribute.type === 'mdxJsxAttribute' &&
          attribute.name === 'data-markdown-import' &&
          attribute.value === null
      ));
  const isTableStructure = name !== null && tableStructure.has(name);
  const children = node.children.map((child, index) => {
    // remark-rehype adds line breaks between rows and sections for pretty HTML.
    if (
      isTableStructure &&
      child.type === 'text' &&
      /^[\t\n\f\r ]*$/.test(child.value)
    ) {
      return null;
    }
    return renderNode(child, registry, index, importedText);
  });
  if (
    !name ||
    (!nativeTags.has(name) &&
      !(/^[A-Z][A-Za-z0-9]*$/u.test(name) && Object.hasOwn(registry, name)))
  )
    return createElement(Fragment, { key }, ...children);

  const attributes = new Map<string, StoredValue>();
  if (node.type === 'element') {
    for (const [prop, value] of Object.entries(node.properties))
      if (value != null) attributes.set(prop, value);
  } else {
    for (const attribute of node.attributes) {
      if (attribute.type !== 'mdxJsxAttribute') continue;
      const { name: prop, value } = attribute;
      if (typeof value === 'object' && value !== null) {
        try {
          attributes.set(prop, JSON.parse(value.value) as StoredValue);
        } catch {
          // Older Vault serializers wrapped code samples in template delimiters.
          const expression = value.data?.estree?.body[0];
          if (
            prop === 'code' &&
            (name === 'VaultCodeBlock' || name === 'MarkdownCodeBlock') &&
            expression?.type === 'ExpressionStatement' &&
            expression.expression.type === 'TemplateLiteral'
          ) {
            attributes.set(prop, value.value.trim().slice(1, -1));
          }
        }
      } else {
        attributes.set(prop, value ?? true);
      }
    }
  }

  const props = getStoredComponentProps(name, attributes);
  const component = Object.hasOwn(registry, name) ? registry[name]! : name;
  return createElement(component, { ...props, key }, ...children);
}

/** Parse Markdown and the editor's literal component tags into React, without running document code. */
export function renderStoredMarkdown(
  content: string,
  components?: MdxRendererComponents
): ReactNode {
  const registry = { ...previewComponents, ...components };
  const tree = processor.runSync(processor.parse(content));
  return tree.children.map((child, index) =>
    renderNode(child, registry, index)
  );
}
