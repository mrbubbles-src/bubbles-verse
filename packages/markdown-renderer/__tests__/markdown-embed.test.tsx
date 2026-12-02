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
    expect(screen.getByTitle('Demo')).toHaveAttribute('src', embed);
  });

  it.each([
    'https://example.test/article',
    '/local',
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
