import type { MarkdownEditorSubmitData } from '@bubbles/markdown-editor';

type Save = { payload: MarkdownEditorSubmitData; primaryCategoryId: string };
type EntryMutation =
  | ({ mode: 'create' } & Save)
  | ({ mode: 'edit'; id: string } & Save)
  | { mode: 'delete'; id: string };

const saveFailure = 'Der Vault-Eintrag konnte gerade nicht gespeichert werden.';
const deleteFailure = 'Der Vault-Eintrag konnte gerade nicht gelöscht werden.';

/** Submit a validated editor operation. Return null on success, otherwise a displayable error. */
export async function mutateVaultEntry(
  change: EntryMutation
): Promise<string | null> {
  const fallback = change.mode === 'delete' ? deleteFailure : saveFailure;
  const endpoint =
    change.mode === 'create'
      ? '/api/vault/entries'
      : `/api/vault/entries/${encodeURIComponent(change.id)}`;
  try {
    const request =
      change.mode === 'delete'
        ? { method: 'DELETE' }
        : {
            method: change.mode === 'edit' ? 'PATCH' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...change.payload,
              primaryCategoryId: change.primaryCategoryId,
            }),
          };
    const response = await fetch(endpoint, request);
    if (!response.ok) {
      const body: unknown = await response.json();
      if (
        body &&
        typeof body === 'object' &&
        'message' in body &&
        typeof body.message === 'string' &&
        body.message.trim()
      )
        return body.message;
      return fallback;
    }
    return null;
  } catch {
    // A disconnected browser and an unreadable error page both leave the draft intact.
  }
  return fallback;
}
