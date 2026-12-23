/**
 * Reads a selected file as UTF-8 text.
 * Uses `File.text()` when available and falls back to `FileReader` for
 * environments that do not implement the modern file API.
 *
 * @param file - Browser file object selected from the import control.
 * @returns Promise resolving to the file contents as text.
 */
const readFileAsText = (file: File): Promise<string> => {
  if (typeof file.text === 'function') {
    return file.text();
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        resolve(result);
        return;
      }
      reject(new Error('Unable to read file contents.'));
    };
    reader.onerror = () => reject(new Error('Unable to read file contents.'));
    reader.readAsText(file);
  });
};

const pendingReads = new WeakMap<HTMLInputElement, Promise<string>>();

/** Capture the selection before awaiting I/O so the same file can be selected again.
 * Ignore late results if the form changed class, was unmounted or started a new import.
 */
export async function readSelection(input: HTMLInputElement) {
  const file = input.files?.[0];
  if (!file) return;
  input.value = '';
  const pending = readFileAsText(file);
  pendingReads.set(input, pending);
  try {
    const text = await pending;
    if (input.isConnected && pendingReads.get(input) === pending)
      return { text, file };
  } catch (error) {
    if (input.isConnected && pendingReads.get(input) === pending) throw error;
  } finally {
    if (pendingReads.get(input) === pending) pendingReads.delete(input);
  }
}
