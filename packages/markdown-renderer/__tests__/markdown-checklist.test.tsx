import type { ReactNode } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MarkdownChecklist } from '../src';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@bubbles/ui/shadcn/tooltip', () => ({
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({
    children,
    render,
  }: {
    children?: ReactNode;
    render?: ReactNode;
  }) => <>{render ?? children}</>,
  TooltipContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

describe('MarkdownChecklist', () => {
  it('keeps linked labels mounted as siblings move, including duplicate labels', () => {
    const row = { content: '<a href="/docs">Details</a>' };
    const { rerender } = render(<MarkdownChecklist items={[row, row]} />);
    const [first, second] = screen.getAllByRole('link');
    rerender(<MarkdownChecklist items={[{ content: 'First' }, row, row]} />);
    const moved = screen.getAllByRole('link');
    expect(moved).toHaveLength(2);
    expect(moved[0]).toBe(first);
    expect(moved[1]).toBe(second);
  });

  it('renders editor line breaks and keeps escaped or attributed tags literal', () => {
    const { container } = render(
      <MarkdownChecklist
        items={[
          {
            content:
              'First<br><br />Second &lt;br&gt; <br title="example"> <a href="/docs">Read<br>more</a>',
            meta: { checked: true },
          },
        ]}
      />
    );

    expect(container.querySelectorAll('br')).toHaveLength(3);
    expect(container.querySelector('br + br')?.nextSibling?.textContent).toBe(
      'Second <br> <br title="example"> '
    );
    expect(container.querySelector('a > br')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('decodes checklist text and link attributes once', () => {
    const { container } = render(
      <MarkdownChecklist
        items={[
          {
            content:
              'Use &lt;T&gt; <a href="/docs?a=1&amp;b=2">Öl &amp; Maß</a> &amp;lt;',
          },
        ]}
      />
    );
    const link = container.querySelector('a');
    expect(link).toHaveAttribute('href', '/docs?a=1&b=2');
    expect(link).toHaveTextContent('Öl & Maß');
    expect(container.querySelector('label')).toHaveTextContent('Use <T>');
    expect(container.querySelector('label')?.textContent).toContain('&lt;');
  });

  it('renders nested readonly checklist items and markdown links', () => {
    const { container } = render(
      <MarkdownChecklist
        items={[
          {
            content: 'Read <a href="/modules/foo">Module</a> next',
            meta: { checked: true },
            items: [
              {
                content: 'Child item',
                meta: { checked: false },
              },
            ],
          },
        ]}
      />
    );

    expect(screen.getByText('Module')).toBeInTheDocument();
    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(
      2
    );
    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      '/modules/foo'
    );
  });
});
