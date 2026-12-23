import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { ScrollArea } from '../src/components/shadcn/scroll-area';

it('names the native scroll viewport and observes its content as it expands', async () => {
  const { container } = render(
    <ScrollArea viewportProps={{ role: 'group', 'aria-label': 'Timeline' }}>
      <button>Open</button>
    </ScrollArea>
  );
  const viewport = await screen.findByRole('group', { name: 'Timeline' });
  expect(viewport).toHaveAttribute('data-slot', 'scroll-area-viewport');
  expect(viewport).toHaveAttribute('tabindex', '-1');
  expect(
    viewport.querySelector('[data-slot=scroll-area-content]')
  ).toContainElement(screen.getByRole('button'));
  expect(
    container.querySelector('[data-slot=scroll-area-scrollbar]')
  ).toBeNull();
});
