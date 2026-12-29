import type { PilotStore } from '@/scripts/vault-mcp-pilot/notes';

import { describe, expect, it } from 'vitest';

import {
  readPilotNote,
  submitInput,
  submitPilotNote,
} from '@/scripts/vault-mcp-pilot/notes';
import { memoryPilot } from '@/scripts/vault-mcp-pilot/workspace';

const spaceId = 'sandbox';
const welcome = { spaceId, noteId: 'welcome' };
const denied = { error: 'unavailable' };
const direct = () =>
  ({
    spaceId,
    requestId: crypto.randomUUID(),
    sample: 'paginate',
    intent: 'internal_if_allowed',
  }) as const;

function setup() {
  const workspace = memoryPilot();
  workspace.setMode('first', 'release');
  workspace.setMode('second', 'review');
  return {
    workspace,
    first: workspace.connect('first'),
    second: workspace.connect('second'),
  };
}

async function create(store: PilotStore) {
  const result = await submitPilotNote(store, direct());
  if (!('revisionId' in result)) throw new Error('Expected a new note');
  return result;
}

describe('synthetic Vault notes', () => {
  it('uses the same connection to release, update and then propose both kinds of change', async () => {
    const { workspace, first, second } = setup();
    const original = await create(first);
    expect(original.status).toBe('released_internal');
    const update = await submitPilotNote(first, {
      ...direct(),
      baseRevisionId: original.revisionId,
      sample: 'ordering',
    });
    if (!('revisionId' in update)) throw new Error('Expected a revision');
    expect(update).toMatchObject({
      noteId: original.noteId,
      status: 'released_internal',
    });
    workspace.setMode('first', 'review');
    const proposal = { ...direct(), baseRevisionId: update.revisionId };
    const edit = await submitPilotNote(first, proposal);
    const pending = await create(first);
    expect(edit).toMatchObject({
      noteId: original.noteId,
      status: 'pending_review',
    });
    expect(pending.status).toBe('pending_review');
    expect(
      await readPilotNote(second, { spaceId, noteId: pending.noteId })
    ).toEqual(denied);
    expect(
      await readPilotNote(second, { spaceId, noteId: original.noteId })
    ).toEqual({
      ...update,
      connectionId: 'second',
      text: 'Include a unique tie breaker in the page order.',
    });
    workspace.setMode('first', 'release');
    expect(await submitPilotNote(first, proposal)).toEqual(edit);
    expect((await first.load())?.changes).toHaveLength(4);
  });

  it('does not expose missing, unauthorized or pending targets', async () => {
    const { first, second, workspace } = setup();
    const pending = await create(second);
    for (const other of ['hidden', 'unknown', 'public']) {
      expect(
        await readPilotNote(first, { ...welcome, spaceId: other })
      ).toEqual(denied);
      expect(
        await submitPilotNote(first, { ...direct(), spaceId: other })
      ).toEqual(denied);
    }
    for (const baseRevisionId of [pending.revisionId, crypto.randomUUID()]) {
      expect(
        await submitPilotNote(first, { ...direct(), baseRevisionId })
      ).toEqual(denied);
    }
    expect(await readPilotNote(workspace.connect('missing'), welcome)).toEqual(
      denied
    );
    expect((await first.load())?.changes).toHaveLength(1);
  });

  it('rechecks access before replay and keeps credentials separate', async () => {
    const { first, second, workspace } = setup();
    const input = direct();
    const a = await submitPilotNote(first, input);
    const b = await submitPilotNote(second, input);
    expect(b).not.toEqual(a);
    expect(await submitPilotNote(first, { ...input, sample: 'count' })).toEqual(
      { error: 'request_conflict' }
    );
    workspace.setMode('first', 'read');
    expect(await submitPilotNote(first, input)).toEqual(denied);
    expect(await readPilotNote(first, welcome)).toMatchObject({
      connectionId: 'first',
    });
    workspace.setMode('first', 'revoked');
    expect(await submitPilotNote(first, input)).toEqual(denied);
    expect(await readPilotNote(first, welcome)).toEqual(denied);
    expect(await submitPilotNote(second, input)).toEqual(b);
    expect((await second.load())?.changes).toHaveLength(2);
  });

  it('rechecks the grant when it changes between authorization and storage', async () => {
    const { workspace, first } = setup();
    const write = submitPilotNote(first, direct());
    workspace.setMode('first', 'review');
    expect(await write).toMatchObject({ status: 'pending_review' });
    const another = submitPilotNote(first, direct());
    workspace.setMode('first', 'revoked');
    expect(await another).toEqual(denied);
  });

  it('stores concurrent retries once and rejects a stale second edit', async () => {
    const { first } = setup();
    const input = direct();
    const [a, b] = await Promise.all([
      submitPilotNote(first, input),
      submitPilotNote(first, input),
    ]);
    expect(a).toEqual(b);
    if (!('revisionId' in a)) throw new Error('Expected a revision');
    const results = await Promise.all(
      [direct(), direct()].map((write) =>
        submitPilotNote(first, { ...write, baseRevisionId: a.revisionId })
      )
    );
    expect(results).toContainEqual({ error: 'stale_revision' });
    expect((await first.load())?.changes).toHaveLength(2);
  });

  it('accepts only fixed samples and defaults to review', () => {
    expect(submitInput.parse({ ...direct(), intent: undefined }).intent).toBe(
      'review_only'
    );
    for (const fields of [
      { sample: 'arbitrary text' },
      { role: 'owner' },
      { requestId: '' },
    ]) {
      expect(submitInput.safeParse({ ...direct(), ...fields }).success).toBe(
        false
      );
    }
  });
});
