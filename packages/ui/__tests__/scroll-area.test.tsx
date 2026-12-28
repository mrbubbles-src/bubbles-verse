import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

it.each(['horizontal', 'vertical'] as const)(
  'renders the %s thumb when the content overflows',
  async (orientation) => {
    const { container } = render(
      <ScrollArea
        orientation={orientation === 'vertical' ? undefined : orientation}
        viewportProps={{ role: 'group', 'aria-label': 'Items' }}>
        Items
      </ScrollArea>
    );
    const viewport = screen.getByRole('group', { name: 'Items' });
    Object.defineProperties(viewport, {
      clientWidth: { value: 300 },
      clientHeight: { value: 200 },
      scrollWidth: { value: orientation === 'horizontal' ? 900 : 300 },
      scrollHeight: { value: orientation === 'vertical' ? 600 : 200 },
    });
    fireEvent.scroll(viewport);
    await waitFor(() => {
      expect(
        container.querySelector('[data-slot=scroll-area-scrollbar]')
      ).toHaveAttribute('data-orientation', orientation);
    });
  }
);
