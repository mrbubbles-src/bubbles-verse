import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProvider } from '@/__tests__/test-utils';
import StudentForm from '@/components/students/student-form';

describe('StudentForm', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  const setupUser = () => userEvent.setup();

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

  it('adds student on submit', async () => {
    const user = setupUser();
    renderWithProvider(
      <StudentForm skeleton={<div data-testid="student-form-skeleton" />} />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/student name/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/student name/i);
    const button = screen.getByRole('button', { name: /add student/i });

    await user.type(input, 'John Doe');
    await user.click(button);

    // Input should be cleared after successful add
    expect(input).toHaveValue('');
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

  it('clears input after successful add', async () => {
    const user = setupUser();
    renderWithProvider(
      <StudentForm skeleton={<div data-testid="student-form-skeleton" />} />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/student name/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/student name/i);
    const button = screen.getByRole('button', { name: /add student/i });

    await user.type(input, 'John Doe');

    expect(input).toHaveValue('John Doe');

    await user.click(button);

    expect(input).toHaveValue('');
  });

  it('clears error when typing', async () => {
    const user = setupUser();
    renderWithProvider(
      <StudentForm skeleton={<div data-testid="student-form-skeleton" />} />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/student name/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/student name/i);
    const button = screen.getByRole('button', { name: /add student/i });

    // Trigger error first
    await user.click(button);

    expect(
      screen.getByText(/enter at least one new student name/i)
    ).toBeInTheDocument();

    // Type to clear error
    await user.type(input, 'J');

    expect(
      screen.queryByText(/enter at least one new student name/i)
    ).not.toBeInTheDocument();
  });

  it('handles comma-separated names', async () => {
    const user = setupUser();
    renderWithProvider(
      <StudentForm skeleton={<div data-testid="student-form-skeleton" />} />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/student name/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/student name/i);
    const button = screen.getByRole('button', { name: /add student/i });

    await user.type(input, 'John Doe, Jane Smith, Bob Wilson');
    await user.click(button);

    // Input should be cleared after successful add
    expect(input).toHaveValue('');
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
