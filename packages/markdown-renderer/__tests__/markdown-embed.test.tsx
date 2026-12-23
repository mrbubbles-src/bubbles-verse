import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MarkdownEmbed } from '../src/components/markdown-embed';

describe('MarkdownEmbed', () => {
  it.each([
    'https://www.youtube.com/embed/demo?start=3',
    'https://platform.twitter.com/embed/Tweet.html?id=123',
    'https://codepen.io/author/embed/demo',
  ])('renders supported external player %s', (embed) => {
    render(<MarkdownEmbed embed={embed} caption="Demo" />);
    const frame = screen.getByTitle('Demo');
    expect(frame).toHaveAttribute('src', embed);
    expect(frame).toHaveAttribute('loading', 'lazy');
    expect(frame).toHaveAttribute(
      'referrerpolicy',
      'strict-origin-when-cross-origin'
    );
    expect(frame).toHaveAttribute(
      'sandbox',
      embed.includes('codepen.io')
        ? 'allow-scripts'
        : 'allow-scripts allow-same-origin allow-presentation'
    );
    expect(frame.getAttribute('allow')).not.toContain('clipboard');
  });

  it.each([
    'https://example.test/article',
    '/local',
    'https://www.youtube.com.mrbubbles-src.dev/embed/local',
    'https://www.youtube.com@localhost/embed/local',
    'https://www.youtube.com:8443/embed/other',
    'https://user@codepen.io/author/embed/demo',
    'http://www.youtube.com/embed/demo',
    'javascript:alert(0)',
    'https://www.youtube.com/feed',
  ])('keeps the caption for unsupported source %s', (embed) => {
    render(<MarkdownEmbed embed={embed} caption="Demo" />);
    expect(screen.queryByTitle('Demo')).toBeNull();
    expect(screen.getByText('Demo')).toBeInTheDocument();
  });

  it('links legacy Gist markup to the original article', () => {
    const embed =
      'data:text/html;charset=utf-8,<a href="https://gist.github.com/user/abcd.js">Gist</a>';
    render(<MarkdownEmbed embed={embed} caption="Demo" />);
    expect(screen.getByRole('link', { name: 'Demo' })).toHaveAttribute(
      'href',
      'https://gist.github.com/user/abcd'
    );
    expect(screen.queryByTitle('Demo')).toBeNull();
  });
});
