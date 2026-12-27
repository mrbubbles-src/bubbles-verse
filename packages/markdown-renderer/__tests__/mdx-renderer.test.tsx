import type { ReactNode } from 'react';

import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { MdxRenderer } from '../src';
import {
  defaultComponents,
  previewComponents,
} from '../src/default-components';

vi.mock('next/image', () => ({
  default: ({ alt, src, ...props }: { alt: string; src: string }) => (
    <img alt={alt} src={src} {...props} />
  ),
}));

describe('MdxRenderer', () => {
  it('renders stored MDX with the package default component registry', async () => {
    render(
      <MdxRenderer
        content={
          '# Hello world\n\n<MarkdownAlerts type="info">Heads up</MarkdownAlerts>'
        }
      />
    );

    expect(
      await screen.findByRole('heading', { name: 'Hello world' })
    ).toBeInTheDocument();
    expect(await screen.findByText('Heads up')).toBeInTheDocument();
    expect(screen.getByText(/Vaulty/)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /violetter Tresor/ })
    ).toHaveAttribute('src', expect.stringContaining('vaulty.webp'));
  });

  it('shows the same signature for legacy Vault content in the shared editor preview', () => {
    render(
      <MdxRenderer
        content={'<VaultAlerts type="warning">Careful</VaultAlerts>'}
        components={previewComponents}
      />
    );
    expect(screen.getByText('Careful')).toBeInTheDocument();
    expect(screen.getByText(/Vaulty/)).toBeInTheDocument();
    expect(screen.getByAltText(/violetter Tresor/)).toBeInTheDocument();
  });

  it('keeps a legacy inline Vault alert out of surrounding paragraphs with links and emphasis', () => {
    const { container } = render(
      <MdxRenderer
        content={
          'Before [link](/docs) <VaultAlerts type="info">Notice</VaultAlerts> **after**'
        }
        components={{
          a: 'a',
          VaultAlerts: ({ children }: { children?: ReactNode }) => (
            <aside>{children}</aside>
          ),
        }}
      />
    );

    expect(
      Array.from(container.children, (element) => element.tagName)
    ).toEqual(['P', 'ASIDE', 'P']);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/docs');
    expect(container.querySelector('p strong')).toHaveTextContent('after');
  });

  it('uses the client-safe preview image component by default', async () => {
    render(
      <MdxRenderer
        content={
          '<MarkdownImage url="https://cdn.example.com/image.png" caption="Preview image" />'
        }
      />
    );

    expect(await screen.findByAltText('Preview image')).toHaveAttribute(
      'src',
      'https://cdn.example.com/image.png'
    );
    expect(previewComponents.MarkdownImage).not.toBe(
      defaultComponents.MarkdownImage
    );
  });

  it('lets consumers override and extend MDX components', async () => {
    render(
      <MdxRenderer
        content={'# Hello override\n\n<Callout>Extended component</Callout>'}
        components={{
          h1: ({ children }: { children?: ReactNode }) => (
            <h1 data-testid="custom-heading">{children}</h1>
          ),
          Callout: ({ children }: { children?: ReactNode }) => (
            <aside data-testid="custom-callout">{children}</aside>
          ),
        }}
      />
    );

    expect(await screen.findByTestId('custom-heading')).toHaveTextContent(
      'Hello override'
    );
    const callout = await screen.findByTestId('custom-callout');
    expect(callout).toHaveTextContent('Extended component');
    expect(callout.closest('p')).toBeNull();
  });

  it('keeps standalone extensions stable through HTML parsing and leaves inline text and links in paragraphs', () => {
    const article = (
      <MdxRenderer
        content={[
          '<Callout>Note</Callout>',
          'Read <Tag>this</Tag> first.',
          '<VaultLink href="/docs">Docs</VaultLink>',
        ].join('\n\n')}
        components={{ Callout: 'aside', Tag: 'mark', VaultLink: 'a' }}
      />
    );
    const markup = renderToString(article);
    const container = document.createElement('div');
    container.innerHTML = markup;
    expect(Array.from(container.children, (node) => node.tagName)).toEqual([
      'ASIDE',
      'P',
      'P',
    ]);
    expect(container.querySelector('p mark')).toHaveTextContent('this');
    expect(container.querySelector('p a')).toHaveAttribute('href', '/docs');
  });

  it('reads static strings inside imported editor blocks and displays other expressions verbatim', () => {
    const { container } = render(
      <MdxRenderer
        content={[
          '<div data-markdown-import>',
          'Imported {"*literal*"} {2 + 3}',
          '</div>',
          'Original {"quoted"}',
        ].join('\n\n')}
      />
    );
    expect(
      Array.from(
        container.querySelectorAll('p'),
        (paragraph) => paragraph.textContent
      )
    ).toEqual(['Imported *literal* {2 + 3}', 'Original {"quoted"}']);
  });

  it('renders document expressions as text and only mounts registered tags', () => {
    const { container } = render(
      <MdxRenderer
        content={
          '# Safe heading\n\nTotal {2 + 3}\n\n<Unregistered>Plain content</Unregistered>\n\n<iframe title="Example frame" />'
        }
      />
    );
    expect(screen.getByText('Total {2 + 3}')).toBeInTheDocument();
    expect(
      screen.getByText('Plain content', { exact: false })
    ).toBeInTheDocument();
    expect(container.querySelector('iframe, unregistered')).toBeNull();
  });

  it('preserves block IDs, inline marks, GFM tables and inert code examples', () => {
    const code = 'const sample = { total: 3 };';
    const { container } = render(
      <MdxRenderer
        content={[
          '<div data-block-id="intro" id="start" className="topic-anchor-target">',
          'Text with <kbd className="editorjs-inline-hotkey">K</kbd>.',
          '</div>',
          '| A | B |\n|---|---|\n| left | right |',
          '<MarkdownCodeBlock code={' + JSON.stringify(code) + '} />',
        ].join('\n\n')}
        components={{
          MarkdownCodeBlock: ({ code }: { code: string }) => (
            <code>{code}</code>
          ),
        }}
      />
    );
    expect(
      container.querySelector('[data-block-id="intro"] kbd')
    ).toHaveTextContent('K');
    expect(screen.getByRole('cell', { name: 'right' })).toBeInTheDocument();
    expect(screen.getByText(code)).toBeInTheDocument();
  });

  it('keeps wide tables in their own scrollable area in the editor preview', () => {
    render(
      <MdxRenderer
        components={previewComponents}
        content={
          'Before\n\n| A | B | C |\n|---|---|---|\n| cell | before **bold** after | end |\n\nAfter'
        }
      />
    );
    const table = screen.getByRole('table');
    expect(table).toHaveClass('w-full', 'wrap-anywhere');
    const region = table.parentElement;
    expect(region).toHaveClass('max-w-full', 'overflow-x-auto');
    expect(region).toContainElement(screen.getByRole('cell', { name: 'end' }));
    expect(region).not.toContainElement(screen.getByText('Before'));
    expect(region).not.toContainElement(screen.getByText('After'));
  });

  it('keeps parser whitespace out of table structure and preserves spaces inside cells', () => {
    const { container } = render(
      <MdxRenderer
        content={'| Name | Info |\n|---|---|\n| A | before **bold** after |'}
      />
    );

    for (const element of container.querySelectorAll(
      'table, thead, tbody, tr'
    )) {
      expect(
        Array.from(element.childNodes).every(
          (child) => child.nodeType === Node.ELEMENT_NODE
        )
      ).toBe(true);
    }
    const cell = screen.getByRole('cell', { name: 'before bold after' });
    expect(cell.textContent).toBe('before bold after');
    expect(cell.querySelector('strong')).toHaveTextContent('bold');
  });

  it('reads legacy JSON checklist rows and drops undeclared or computed attributes', () => {
    const { container } = render(
      <MdxRenderer
        content={[
          '<MarkdownChecklist items={[{"content":"First row","meta":{"checked":true}}]} />',
          '<a href="urn:example:article" title={articleTitle} style="color: red">Reference</a>',
        ].join('\n\n')}
      />
    );
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByText('First row')).toBeInTheDocument();
    expect(screen.getByText('Reference')).toBeInTheDocument();
    expect(container.querySelector('a, [style]')).toBeNull();
  });

  it('renders a local error state when MDX compilation fails', async () => {
    render(<MdxRenderer content={'<Broken'} />);

    expect(
      await screen.findByText(/failed to render markdown/i)
    ).toBeInTheDocument();
  });
});
