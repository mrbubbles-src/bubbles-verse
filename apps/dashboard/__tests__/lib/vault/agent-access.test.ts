import type {
  VaultAgentAccess,
  VaultAgentGrant,
} from '@/lib/vault/agent-access';

import {
  agentSubmissionStatus,
  canReadReleasedKnowledge,
} from '@/lib/vault/agent-access';

import { describe, expect, it } from 'vitest';

const target = { kind: 'internal', spaceId: 'one' } as const;
const grant: VaultAgentGrant = {
  membershipId: 'current',
  active: true,
  target,
  actions: ['read', 'suggest', 'release_internal'],
};
const full: VaultAgentAccess = { target, membership: grant, connection: grant };
const direct = 'internal_if_allowed';

describe('Vault agent access', () => {
  it.each(['create', 'update'] as const)(
    'requires an explicit request and both release grants for %s',
    (change) => {
      expect(agentSubmissionStatus(full, change)).toBe('pending_review');
      expect(agentSubmissionStatus(full, change, direct)).toBe(
        'released_internal'
      );
      const reduced: VaultAgentGrant = {
        ...grant,
        actions: ['read', 'suggest'],
      };
      for (const access of [
        { ...full, membership: reduced },
        { ...full, connection: reduced },
      ]) {
        expect(canReadReleasedKnowledge(access)).toBe(true);
        expect(agentSubmissionStatus(access, change, direct)).toBe(
          'pending_review'
        );
      }
    }
  );

  it('allows suggestions without granting read or update access', () => {
    const connection: VaultAgentGrant = { ...grant, actions: ['suggest'] };
    const access = { ...full, connection };
    expect(canReadReleasedKnowledge(access)).toBe(false);
    expect(agentSubmissionStatus(access, 'create')).toBe('pending_review');
    expect(agentSubmissionStatus(access, 'update')).toBeNull();
  });

  it('requires suggest even when read and release are granted', () => {
    const membership: VaultAgentGrant = {
      ...grant,
      actions: ['read', 'release_internal'],
    };
    const access = { ...full, membership };
    expect(canReadReleasedKnowledge(access)).toBe(true);
    expect(agentSubmissionStatus(access, 'create', direct)).toBeNull();
    expect(agentSubmissionStatus(access, 'update', direct)).toBeNull();
  });

  it('only accepts proposals for public knowledge, including updates', () => {
    const target = { kind: 'public' } as const;
    const publicGrant = { ...grant, target };
    const access = { target, membership: publicGrant, connection: publicGrant };
    expect(agentSubmissionStatus(access, 'create', direct)).toBe(
      'pending_review'
    );
    expect(agentSubmissionStatus(access, 'update', direct)).toBe(
      'pending_review'
    );
  });

  it.each<VaultAgentAccess>([
    { ...full, target: { kind: 'internal', spaceId: 'two' } },
    { ...full, target: { kind: 'public' } },
    { ...full, membership: null },
    { ...full, connection: null },
    { ...full, membership: { ...grant, active: false } },
    { ...full, connection: { ...grant, active: false } },
    { ...full, membership: { ...grant, membershipId: 'reinvited' } },
    { ...full, connection: { ...grant, target: { kind: 'public' } } },
    {
      ...full,
      membership: { ...grant, target: { kind: 'internal', spaceId: 'two' } },
    },
  ])('denies unbound, inactive or mismatched grants (case %#)', (access) => {
    expect(canReadReleasedKnowledge(access)).toBe(false);
    expect(agentSubmissionStatus(access, 'create', direct)).toBeNull();
    expect(agentSubmissionStatus(access, 'update', direct)).toBeNull();
  });
});
