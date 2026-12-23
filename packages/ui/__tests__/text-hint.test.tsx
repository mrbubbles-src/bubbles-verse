import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { HelpTip, OverflowTooltip } from '../src/components/text-hint';

it('checks the clipped label at focus time and keeps the original action accessible', async () => {
  const user = userEvent.setup();
  const action = vi.fn();
  render(
    <OverflowTooltip text="Eine lange Zeile">
      <button onClick={action}>
        <span className="truncate">Eine lange Zeile</span>
      </button>
    </OverflowTooltip>
  );
  let width = 160;
  Object.defineProperties(screen.getByText('Eine lange Zeile'), {
    clientWidth: { get: () => width },
    scrollWidth: { value: 150 },
  });
  await user.tab();
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  await user.tab();
  width = 90;
  await user.tab();
  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'Eine lange Zeile'
  );
  await user.keyboard('{Enter}');
  expect(action).toHaveBeenCalledTimes(1);
});
it('allows a tap on a help icon and closes it on Escape', async () => {
  const user = userEvent.setup();
  render(<HelpTip label="Mehr erfahren">Hilfe zur Platzierung</HelpTip>);
  await user.click(screen.getByRole('button', { name: 'Mehr erfahren' }));
  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'Hilfe zur Platzierung'
  );
  expect(screen.getByRole('button')).toHaveAccessibleDescription(
    'Hilfe zur Platzierung'
  );
  await user.keyboard('{Escape}');
  await waitFor(() =>
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  );
});
