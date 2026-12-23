import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Marquee } from '../src/components/shadcn/marquee';

it('keeps repeated items out of the accessibility tree and tab order by default', () => {
  const { container } = render(
    <Marquee repeat={2} pauseOnHover>
      <a href="/demo">Demo</a>
    </Marquee>
  );
  expect(screen.getAllByRole('link')).toHaveLength(1);
  const copy = container.querySelector('[aria-hidden="true"]');
  expect(copy).toHaveAttribute('inert');
  expect(copy).toHaveTextContent('Demo');
});

it('accepts a separate pointer target for a visual copy', () => {
  const { container } = render(
    <Marquee
      repeat={2}
      copies={
        <a href="/demo" tabIndex={-1}>
          Kopie
        </a>
      }>
      <a href="/demo">Demo</a>
    </Marquee>
  );
  const copy = container.querySelector('[aria-hidden="true"]');
  expect(copy).not.toHaveAttribute('inert');
  expect(copy).toHaveTextContent('Kopie');
  expect(screen.getAllByRole('link')).toHaveLength(1);
});
