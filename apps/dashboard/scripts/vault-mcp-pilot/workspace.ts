import type { VaultAgentGrant } from '../../lib/vault/agent-access';
import type { PilotChange, PilotSnapshot, PilotStore } from './notes';

export type PilotMode = 'read' | 'review' | 'release' | 'revoked';

export function pilotSnapshot(
  connectionId: string,
  mode: PilotMode,
  version: number,
  changes: readonly PilotChange[]
): PilotSnapshot | null {
  if (mode === 'revoked') return null;
  const membership: VaultAgentGrant = {
    membershipId: 'pilot',
    target: { kind: 'internal', spaceId: 'sandbox' },
    active: true,
    actions: ['read', 'suggest', 'release_internal'],
  };
  const actions: Record<
    Exclude<PilotMode, 'revoked'>,
    VaultAgentGrant['actions']
  > = {
    read: ['read'],
    review: ['read', 'suggest'],
    release: membership.actions,
  };
  return {
    connectionId,
    version,
    membership,
    connection: { ...membership, actions: actions[mode] },
    changes,
  };
}

/** A disposable, single-process workspace for tests and loopback clients. */
export function memoryPilot() {
  let version = 0;
  let changes: readonly PilotChange[] = [];
  const connections = new Map<string, PilotMode>();
  return {
    setMode(id: string, mode: PilotMode) {
      connections.set(id, mode);
      version++;
    },
    connect(id: string): PilotStore {
      return {
        async load() {
          return pilotSnapshot(
            id,
            connections.get(id) ?? 'revoked',
            version,
            changes
          );
        },
        async append(expectedVersion, change) {
          if (expectedVersion !== version || change.connectionId !== id)
            return false;
          changes = [...changes, change];
          version++;
          return true;
        },
      };
    },
  };
}
