import { z } from 'zod';

import type {
  SubmissionStatus,
  VaultAgentGrant,
} from '../../lib/vault/agent-access';
import {
  agentSubmissionStatus,
  canReadReleasedKnowledge,
} from '../../lib/vault/agent-access';

const spaceId = z.string().regex(/^[a-z0-9-]{1,48}$/);
const samples = {
  paginate: 'Select one page at the data source.',
  ordering: 'Include a unique tie breaker in the page order.',
  count: 'Count rows after applying the same filters as the page.',
};

export const readInput = z.strictObject({
  spaceId,
  noteId: z.union([z.literal('welcome'), z.uuid()]),
});

export const submitInput = z.strictObject({
  spaceId,
  requestId: z.uuid().describe('Reuse the same UUID only for an exact retry.'),
  sample: z.enum(['paginate', 'ordering', 'count']),
  baseRevisionId: z.uuid().optional().describe('Omit for a new note.'),
  intent: z.enum(['review_only', 'internal_if_allowed']).default('review_only'),
});

type Submission = z.output<typeof submitInput>;
type Receipt = {
  noteId: string;
  revisionId: string;
  status: SubmissionStatus;
};
export type PilotChange = {
  connectionId: string;
  input: Submission;
  receipt: Receipt;
};

/** One account's synthetic workspace. Version covers permissions and notes. */
export type PilotSnapshot = {
  version: number;
  connectionId: string;
  membership: VaultAgentGrant;
  connection: VaultAgentGrant;
  changes: readonly PilotChange[];
};

export type PilotStore = {
  load(): Promise<PilotSnapshot | null>;
  append(expectedVersion: number, change: PilotChange): Promise<boolean>;
};

const unavailable = { error: 'unavailable' } as const;
const target = (spaceId: string) => ({ kind: 'internal', spaceId }) as const;

function released(snapshot: PilotSnapshot, spaceId: string, noteId: string) {
  return [...snapshot.changes]
    .reverse()
    .find(
      (change) =>
        change.input.spaceId === spaceId &&
        change.receipt.noteId === noteId &&
        change.receipt.status === 'released_internal'
    );
}

export async function readPilotNote(
  store: PilotStore,
  input: z.output<typeof readInput>
) {
  const snapshot = await store.load();
  if (
    !snapshot ||
    !canReadReleasedKnowledge({ ...snapshot, target: target(input.spaceId) })
  ) {
    return unavailable;
  }
  const { connectionId } = snapshot;
  if (input.noteId === 'welcome') {
    return {
      connectionId,
      noteId: input.noteId,
      text: 'Synthetic Vault pilot',
    };
  }
  const current = released(snapshot, input.spaceId, input.noteId);
  if (!current) return unavailable;
  return {
    connectionId,
    ...current.receipt,
    text: samples[current.input.sample],
  };
}

export async function submitPilotNote(store: PilotStore, input: Submission) {
  // Retry a lost compare-and-swap against fresh permissions and revisions.
  for (let attempt = 0; attempt < 3; attempt++) {
    const snapshot = await store.load();
    if (!snapshot) return unavailable;
    const access = { ...snapshot, target: target(input.spaceId) };
    const status = agentSubmissionStatus(
      access,
      input.baseRevisionId ? 'update' : 'create',
      input.intent
    );
    if (!status) return unavailable;
    const { changes, connectionId } = snapshot;
    const previous = changes.find(
      (change) =>
        change.connectionId === connectionId &&
        change.input.requestId === input.requestId
    );
    if (previous) {
      if (!canReadReleasedKnowledge(access)) return unavailable;
      const saved = previous.input;
      if (
        saved.spaceId !== input.spaceId ||
        saved.sample !== input.sample ||
        saved.intent !== input.intent ||
        saved.baseRevisionId !== input.baseRevisionId
      )
        return { error: 'request_conflict' };
      return previous.receipt;
    }

    let noteId: string;
    if (input.baseRevisionId) {
      const base = changes.find(
        ({ receipt, input: saved }) =>
          saved.spaceId === input.spaceId &&
          receipt.status === 'released_internal' &&
          receipt.revisionId === input.baseRevisionId
      );
      if (!base) return unavailable;
      noteId = base.receipt.noteId;
      if (released(snapshot, input.spaceId, noteId) !== base) {
        return { error: 'stale_revision' };
      }
    } else {
      noteId = crypto.randomUUID();
    }
    if (changes.length >= 100) return { error: 'pilot_full' };
    const receipt = { noteId, revisionId: crypto.randomUUID(), status };
    if (
      await store.append(snapshot.version, { connectionId, input, receipt })
    ) {
      return receipt;
    }
  }
  return { error: 'retry' };
}
