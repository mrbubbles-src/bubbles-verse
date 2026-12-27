import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProvider } from '@/__tests__/test-utils';
import StudentForm from '@/components/students/student-form';
import StudentTable from '@/components/students/student-table';

function renderRoster() {
  renderWithProvider(
    <>
      <StudentForm skeleton={null} />
      <StudentTable skeleton={null} />
    </>
  );
  return screen.findByLabelText(/student name/i);
}

describe('StudentForm', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  const setupUser = () => userEvent.setup();

  it('keeps the replacement warning visible while class examples are collapsed', async () => {
    const user = setupUser();
    await renderRoster();
    const file = screen.getByLabelText(/import full classes/i);
    const examples = screen.getByRole('button', {
      name: 'Class file examples',
    });

    expect(file).toHaveAccessibleDescription(/its roster is replaced/i);
    expect(screen.getByText(/its roster is replaced/i)).toBeVisible();
    expect(examples).toHaveAttribute('aria-expanded', 'false');
    await user.click(examples);
    expect(
      await screen.findByText(/"classId": "optional-class-id"/)
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Sample name list' })
    ).toHaveAttribute('aria-expanded', 'false');
    await user.click(examples);
    expect(screen.getByText(/its roster is replaced/i)).toBeVisible();
  });

  it('drops one roster at a time and leaves other drags alone', async () => {
    await renderRoster();
    const roster = await screen.findByLabelText(/import students from/i);
    const file = new File(['Lina, Leo'], 'roster.txt', { type: 'text/plain' });
    expect(
      fireEvent.drop(roster, {
        dataTransfer: { types: ['text/plain'], files: [] },
      })
    ).toBe(true);
    fireEvent.drop(roster, { dataTransfer: { files: [file, file] } });
    expect(await screen.findByText('Drop one file at a time.')).toBeVisible();
    expect(screen.queryByText('Lina')).not.toBeInTheDocument();
    fireEvent.drop(roster, { dataTransfer: { files: [file] } });
    expect(await screen.findByText('Lina')).toBeVisible();
    expect(screen.getByText('Leo')).toBeVisible();
    expect(
      screen.queryByText('Drop one file at a time.')
    ).not.toBeInTheDocument();
  });

  it('clears file inputs after class and roster imports, including repeated student files', async () => {
    const user = setupUser();
    renderWithProvider(<StudentForm skeleton={<div />} />);
    const roster = await screen.findByLabelText(/import students from/i);
    const file = new File(['Sam, Lee, Sam'], 'roster.txt', {
      type: 'text/plain',
    });
    await user.upload(roster, file);
    expect(
      await screen.findByText(/Imported 2 students into/)
    ).toBeInTheDocument();
    expect(roster).toHaveValue('');
    await user.upload(roster, file);
    expect(await screen.findByText(/No new students/)).toBeInTheDocument();
    const classes = screen.getByLabelText(/import full classes/i);
    await user.upload(
      classes,
      new File(['New Class: Riley'], 'class.txt', { type: 'text/plain' })
    );
    expect(
      await screen.findByText(/Imported 1 class and 1 student/)
    ).toBeInTheDocument();
    expect(classes).toHaveValue('');
  });

  it('allows cancellation without clearing the current class', async () => {
    const user = setupUser();
    renderWithProvider(<StudentForm skeleton={<div />} />);
    await user.click(
      await screen.findByRole('button', { name: 'Delete All Classes' })
    );
    expect(
      screen.getByRole('alertdialog', { name: 'Delete every class?' })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByLabelText(/student name/i)).toBeEnabled();
  });

  it('renders input and button', async () => {
    renderWithProvider(
      <StudentForm skeleton={<div data-testid="student-form-skeleton" />} />
    );

    // Wait for hydration
    await waitFor(() => {
      expect(screen.getByLabelText(/student name/i)).toBeInTheDocument();
    });

    expect(
      screen.getByRole('button', { name: /add student/i })
    ).toBeInTheDocument();
  });

  it('renders placeholder text', async () => {
    renderWithProvider(
      <StudentForm skeleton={<div data-testid="student-form-skeleton" />} />
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/alex johnson/i)).toBeInTheDocument();
    });
  });

  it('adds student to the active class on submit', async () => {
    const user = setupUser();
    const input = await renderRoster();
    expect(screen.getByText(/· 0 students$/i)).toBeInTheDocument();

    await user.type(input, 'John Doe');
    expect(input).toHaveValue('John Doe');
    await user.click(screen.getByRole('button', { name: /add student/i }));

    expect(input).toHaveValue('');
    expect(screen.getByText(/· 1 student$/i)).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeVisible();
  });

  it('shows error for empty name', async () => {
    const user = setupUser();
    renderWithProvider(
      <StudentForm skeleton={<div data-testid="student-form-skeleton" />} />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/student name/i)).toBeInTheDocument();
    });

    const button = screen.getByRole('button', { name: /add student/i });

    await user.click(button);

    expect(
      screen.getByText(/enter at least one new student name/i)
    ).toBeInTheDocument();
  });

  it('clears input after adding a student with Enter', async () => {
    const user = setupUser();
    const input = await renderRoster();

    await user.type(input, 'Jane Smith');
    expect(input).toHaveValue('Jane Smith');
    await user.keyboard('{Enter}');

    expect(input).toHaveValue('');
    expect(screen.getByText(/· 1 student$/i)).toBeInTheDocument();
    expect(screen.getByText('Jane Smith')).toBeVisible();
  });

  it('clears a whitespace-only name error when typing', async () => {
    const user = setupUser();
    renderWithProvider(
      <StudentForm skeleton={<div data-testid="student-form-skeleton" />} />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/student name/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/student name/i);
    const button = screen.getByRole('button', { name: /add student/i });

    await user.type(input, '   ');
    await user.click(button);

    expect(
      screen.getByText(/enter at least one new student name/i)
    ).toBeInTheDocument();

    await user.type(input, 'J');

    expect(
      screen.queryByText(/enter at least one new student name/i)
    ).not.toBeInTheDocument();
  });

  it('handles comma-separated names in one submission', async () => {
    const user = setupUser();
    const input = await renderRoster();
    const names = ['John Doe', 'Jane Smith', 'Bob Wilson'];

    await user.type(input, names.join(', '));
    await user.click(screen.getByRole('button', { name: /add student/i }));

    expect(input).toHaveValue('');
    expect(screen.getByText(/· 3 students$/i)).toBeInTheDocument();
    for (const name of names) expect(screen.getByText(name)).toBeVisible();
  });

  it('shows file import section', async () => {
    renderWithProvider(
      <StudentForm skeleton={<div data-testid="student-form-skeleton" />} />
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText(/import students from/i)
      ).toBeInTheDocument();
    });

    expect(
      screen.getByLabelText(/import students from \.txt/i)
    ).toBeInTheDocument();
  });
});
