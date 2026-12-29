export type VaultTarget =
  { kind: 'public' } | { kind: 'internal'; spaceId: string };

type AgentAction = 'read' | 'suggest' | 'release_internal';
export type VaultAgentGrant = {
  active: boolean;
  membershipId: string;
  target: VaultTarget;
  actions: readonly AgentAction[];
};

/** Resolve both grants for the authenticated identity at the point of use. */
export type VaultAgentAccess = {
  target: VaultTarget;
  membership: VaultAgentGrant | null;
  connection: VaultAgentGrant | null;
};

export type SubmissionIntent = 'review_only' | 'internal_if_allowed';
export type SubmissionStatus = 'pending_review' | 'released_internal';

function covers(grant: VaultAgentGrant, target: VaultTarget) {
  if (!grant.active) return false;
  if (target.kind === 'public') return grant.target.kind === 'public';
  return (
    target.kind === 'internal' &&
    Boolean(target.spaceId) &&
    grant.target.kind === 'internal' &&
    grant.target.spaceId === target.spaceId
  );
}

function allows(
  { target, membership, connection }: VaultAgentAccess,
  action: AgentAction
) {
  return Boolean(
    membership?.membershipId &&
    connection &&
    membership.membershipId === connection.membershipId &&
    covers(membership, target) &&
    covers(connection, target) &&
    membership.actions.includes(action) &&
    connection.actions.includes(action)
  );
}

export function canReadReleasedKnowledge(access: VaultAgentAccess) {
  return allows(access, 'read');
}

/** A denied submission must never fall back to another target or inbox. */
export function agentSubmissionStatus(
  access: VaultAgentAccess,
  change: 'create' | 'update',
  intent: SubmissionIntent = 'review_only'
): SubmissionStatus | null {
  if (!allows(access, 'suggest')) return null;
  if (change === 'update' && !canReadReleasedKnowledge(access)) return null;

  if (
    access.target.kind === 'internal' &&
    intent === 'internal_if_allowed' &&
    allows(access, 'release_internal')
  ) {
    return 'released_internal';
  }
  return 'pending_review';
}
