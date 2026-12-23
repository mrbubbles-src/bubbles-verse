import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { renderWithProvider } from '@/__tests__/test-utils';
import StudentForm from '../student-form';
import StudentTable from '../student-table';

it('keeps attendance and edits on the right row and deletes only on confirmation', async () => {
  localStorage.clear();
  const user = userEvent.setup();
  renderWithProvider(
    <>
      <StudentForm skeleton={null} />
      <StudentTable skeleton={null} />
    </>
  );
  const input = await screen.findByLabelText('Student name');
  await user.type(input, 'Sam Lee, Riley Day{Enter}');
  await user.click(
    await screen.findByRole('checkbox', { name: 'Mark Sam Lee as absent' })
  );
  expect(screen.getByText('Excluded')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Edit Sam Lee' }));
  const dialog = await screen.findByRole('alertdialog', {
    name: 'Edit student',
  });
  const edit = within(dialog).getByLabelText('Student name');
  await user.clear(edit);
  await user.type(edit, 'Sam Reed');
  await user.click(
    within(dialog).getByRole('button', { name: 'Save Changes' })
  );
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  await user.click(screen.getByRole('button', { name: 'Delete Sam Reed' }));
  const confirm = await screen.findByRole('alertdialog', {
    name: 'Delete Sam Reed?',
  });
  await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
  expect(screen.queryByRole('button', { name: 'Edit Sam Reed' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Edit Riley Day' })).toBeEnabled();
});

it('cancels a bulk action without changing the roster', async () => {
  localStorage.clear();
  const user = userEvent.setup();
  renderWithProvider(
    <>
      <StudentForm skeleton={null} />
      <StudentTable skeleton={null} />
    </>
  );
  await user.type(
    await screen.findByLabelText('Student name'),
    'Sam Lee{Enter}'
  );
  await user.click(await screen.findByRole('button', { name: 'Delete All' }));
  const dialog = await screen.findByRole('alertdialog', {
    name: 'Delete all students in this class?',
  });
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(screen.getByRole('button', { name: 'Edit Sam Lee' })).toBeEnabled();
});
