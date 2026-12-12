type ImportedQuestionDraft = {
  prompt: string;
  answer: string;
};
export type ImportedQuizDraft = {
  title: string;
  description?: string;
  questions: ImportedQuestionDraft[];
};
type QuizImportResult =
  | { status: 'success'; drafts: ImportedQuizDraft[] }
  | { status: 'invalid-json' }
  | { status: 'invalid-schema' };

/**
 * Checks whether a JSON value is a plain object.
 *
 * @param value - Parsed JSON value to inspect.
 * @returns `true` when the value can be safely accessed by object keys.
 */
const isJsonObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Safely reads a string field from a JSON object.
 *
 * @param object - Parsed JSON object.
 * @param key - Field name to read.
 * @returns A string when the field exists and is a string, otherwise `null`.
 */
const getJsonStringField = (
  object: Record<string, unknown>,
  key: string
): string | null => {
  const value = object[key];
  return typeof value === 'string' ? value : null;
};

/**
 * Extracts valid prompt/answer pairs from a JSON value.
 *
 * @param value - Raw `questions` value from parsed JSON.
 * @returns Question drafts with trimmed prompt/answer values.
 */
const parseImportedQuestions = (value: unknown): ImportedQuestionDraft[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  const parsedQuestions: ImportedQuestionDraft[] = [];
  for (const questionValue of value) {
    if (!isJsonObject(questionValue)) continue;
    const promptValue = getJsonStringField(questionValue, 'prompt');
    const answerValue = getJsonStringField(questionValue, 'answer');
    const prompt = promptValue?.trim() ?? '';
    const answer = answerValue?.trim() ?? '';
    if (!prompt || !answer) continue;
    parsedQuestions.push({ prompt, answer });
  }

  return parsedQuestions;
};

/**
 * Parses one quiz object from JSON into a normalized draft.
 *
 * @param value - Raw JSON value expected to match one quiz payload.
 * @returns A normalized draft when valid, otherwise `null`.
 */
const parseImportedQuizDraft = (value: unknown): ImportedQuizDraft | null => {
  if (!isJsonObject(value)) {
    return null;
  }

  const rawTitle = getJsonStringField(value, 'title');
  const descriptionValue = value.description;
  if (descriptionValue !== undefined && typeof descriptionValue !== 'string') {
    return null;
  }
  const questionsValue = value.questions;
  if (!rawTitle || !questionsValue) {
    return null;
  }

  const title = rawTitle.trim();
  const description =
    typeof descriptionValue === 'string' ? descriptionValue.trim() : '';
  if (!title) {
    return null;
  }

  const questions = parseImportedQuestions(questionsValue);
  if (!questions.length) {
    return null;
  }

  return {
    title,
    ...(description ? { description } : {}),
    questions,
  };
};

/**
 * Validates raw import text against the quiz import schema.
 *
 * Expected shapes:
 * 1) `{ "title": string, "description"?: string, "questions": [{ "prompt": string, "answer": string }] }`
 * 2) An array of the same quiz object shape for bulk import.
 *
 * @param payload - UTF-8 text read from the uploaded JSON file.
 * @returns A discriminated result describing success or validation failure.
 */
export const parseQuizImportPayload = (payload: string): QuizImportResult => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return { status: 'invalid-json' };
  }

  if (Array.isArray(parsed)) {
    if (!parsed.length) {
      return { status: 'invalid-schema' };
    }
    const drafts: ImportedQuizDraft[] = [];
    for (const entry of parsed) {
      const parsedDraft = parseImportedQuizDraft(entry);
      if (!parsedDraft) {
        return { status: 'invalid-schema' };
      }
      drafts.push(parsedDraft);
    }
    return { status: 'success', drafts };
  }

  const parsedDraft = parseImportedQuizDraft(parsed);
  if (!parsedDraft) {
    return { status: 'invalid-schema' };
  }
  return { status: 'success', drafts: [parsedDraft] };
};
