import { expect, it, vi } from 'vitest';

import { readSelection } from '../file-import';

/** Simulate delayed disk reads while the user changes files or switches classes. */
function choose(input: HTMLInputElement, text: Promise<string>) {
  const file = new File([], 'students.txt');
  Object.defineProperty(file, 'text', { value: vi.fn(() => text) });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  return readSelection(input);
}

it('accepts only the most recent read of a still-mounted control', async () => {
  const input = document.createElement('input');
  document.body.append(input);
  const old = choose(input, Promise.resolve('old'));
  const current = choose(input, Promise.resolve('current'));
  expect(await old).toBeUndefined();
  expect(await current).toMatchObject({ text: 'current' });
  const dropped = choose(input, Promise.resolve('wrong class'));
  input.remove();
  expect(await dropped).toBeUndefined();
});

it('reports real read errors and permits a retry', async () => {
  const input = document.createElement('input');
  document.body.append(input);
  await expect(
    choose(input, Promise.reject(new Error('Invalid file')))
  ).rejects.toThrow('Invalid file');
  expect(await choose(input, Promise.resolve('retry'))).toMatchObject({
    text: 'retry',
  });
  input.remove();
});
