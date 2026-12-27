import { toast } from '@bubbles/ui/lib/sonner';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProvider } from '@/__tests__/test-utils';
import QuizEditorForm from '@/components/quizzes/quiz-editor-form';

vi.mock('@bubbles/ui/lib/sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('QuizEditorForm', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  /**
   * Renders the quiz editor form with a fresh quiz draft.
   *
   * @returns Testing-library utilities and mounted form content.
   */
  const renderForm = () =>
    renderWithProvider(<QuizEditorForm quiz={null} quizId={null} />);

  it('keeps the saving behavior at the import field and the example optional', async () => {
    const user = userEvent.setup();
    renderForm();
    const file = screen.getByLabelText(/import quiz from json/i);
    const example = screen.getByRole('button', { name: 'Quiz file example' });

    expect(file).toHaveAccessibleDescription(/as a draft.*saves immediately/i);
    expect(screen.getByText(/saves immediately/i)).toBeVisible();
    expect(example).toHaveAttribute('aria-expanded', 'false');
    await user.click(example);
    expect(await screen.findByText(/"title": "Math Quiz"/)).toBeVisible();
    expect(screen.getByLabelText(/quiz title/i)).toHaveValue('');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('renders a unified builder card with question and import controls', () => {
    const { container } = renderForm();

    expect(screen.getByText('Quiz Builder')).toBeInTheDocument();
    expect(screen.getByLabelText(/quiz title/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/quiz description/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/add question/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/import quiz from json/i)).toBeInTheDocument();
    expect(container.querySelector('.overflow-y-auto')).not.toBeInTheDocument();
  });

  it('clears the file control before validation so the same invalid file can be retried', async () => {
    const user = userEvent.setup();
    renderForm();
    const input = screen.getByLabelText(/import quiz from json/i);
    const file = new File(['{'], 'retry.json', { type: 'application/json' });
    for (const count of [1, 2]) {
      await user.upload(input, file);
      await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(count));
      expect(input).toHaveValue('');
    }
  });

  it('imports a valid json file into the current draft', async () => {
    const user = userEvent.setup();
    const { container } = renderForm();

    const fileInput = screen.getByLabelText(/import quiz from json/i);
    const file = new File(
      [
        JSON.stringify({
          title: 'Math Quiz',
          description: 'optional',
          questions: [
            { prompt: 'What is 2 + 2?', answer: '4' },
            { prompt: 'What is 3 + 3?', answer: '6' },
          ],
        }),
      ],
      'quiz.json',
      { type: 'application/json' }
    );

    await user.upload(fileInput, file);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Math Quiz')).toBeInTheDocument();
      expect(screen.getByDisplayValue('optional')).toBeInTheDocument();
      expect(
        screen.getByText(
          'Loaded 2 questions into the draft. Click "Save Quiz" to keep it.'
        )
      ).toBeInTheDocument();
      expect(screen.getAllByText('What is 2 + 2?').length).toBeGreaterThan(0);
      expect(container.querySelector('.overflow-y-auto')).toBeInTheDocument();
    });
  });

  it('shows an error for invalid json files', async () => {
    const user = userEvent.setup();
    renderForm();

    const fileInput = screen.getByLabelText(/import quiz from json/i);
    const file = new File(['{invalid json'], 'broken.json', {
      type: 'application/json',
    });

    await user.upload(fileInput, file);

    await waitFor(() => {
      expect(
        screen.getByText(
          'Invalid JSON file. Please check the format and try again.'
        )
      ).toBeInTheDocument();
    });
  });

  it('shows a schema error for missing required json fields', async () => {
    const user = userEvent.setup();
    renderForm();

    const fileInput = screen.getByLabelText(/import quiz from json/i);
    const file = new File(
      [JSON.stringify({ title: 'Missing questions' })],
      'invalid-schema.json',
      {
        type: 'application/json',
      }
    );

    await user.upload(fileInput, file);

    await waitFor(() => {
      expect(
        screen.getByText(
          'Import must match quiz objects with title and questions[{prompt,answer}].'
        )
      ).toBeInTheDocument();
    });
  });

  it('imports multiple quizzes from a json array', async () => {
    const user = userEvent.setup();
    renderForm();

    const fileInput = screen.getByLabelText(/import quiz from json/i);
    const file = new File(
      [
        JSON.stringify([
          {
            title: 'Quiz A',
            description: 'Set A',
            questions: [{ prompt: '1+1?', answer: '2' }],
          },
          {
            title: 'Quiz B',
            description: 'Set B',
            questions: [{ prompt: '2+2?', answer: '4' }],
          },
        ]),
      ],
      'bulk.json',
      { type: 'application/json' }
    );

    await user.upload(fileInput, file);

    await waitFor(() => {
      expect(
        vi
          .mocked(toast.success)
          .mock.calls.some(
            ([message]) =>
              message ===
              'Saved 2 quizzes from file. The last imported quiz is selected.'
          )
      ).toBe(true);
    });
  });
});
