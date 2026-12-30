import type { PgSchema } from 'drizzle-orm/pg-core';

import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

import { defineCredentials } from './credentials';
import { instant } from './spaces';

export const proposalStates = [
  'pending_review',
  'changes_requested',
  'accepted',
  'rejected',
  'released_internal',
] as const;

export function defineInbox(scope: PgSchema) {
  const base = defineCredentials(scope);
  const { memberships, revisions, credentials } = base;
  const proposals = scope
    .table(
      'knowledge_proposals',
      {
        id: uuid().primaryKey().defaultRandom(),
        spaceId: uuid().notNull(),
        itemId: uuid().notNull(),
        submittedRevisionId: uuid().notNull(),
        candidateRevisionId: uuid().notNull(),
        submittedByMembershipId: uuid().notNull(),
        credentialId: uuid().references(() => credentials.id),
        requestId: uuid().notNull(),
        payloadHash: text().notNull(),
        reason: text().notNull(),
        status: text({ enum: proposalStates }).notNull(),
        createdAt: instant().notNull().defaultNow(),
        updatedAt: instant().notNull().defaultNow(),
      },
      (t) => [
        unique('knowledge_proposal_identity').on(t.spaceId, t.itemId, t.id),
        unique('knowledge_proposal_retry')
          .on(t.submittedByMembershipId, t.credentialId, t.requestId)
          .nullsNotDistinct(),
        foreignKey({
          name: 'knowledge_proposal_author',
          columns: [t.spaceId, t.submittedByMembershipId],
          foreignColumns: [memberships.spaceId, memberships.id],
        }),
        foreignKey({
          name: 'knowledge_original_revision',
          columns: [t.spaceId, t.itemId, t.submittedRevisionId],
          foreignColumns: [revisions.spaceId, revisions.itemId, revisions.id],
        }),
        foreignKey({
          name: 'knowledge_candidate_revision',
          columns: [t.spaceId, t.itemId, t.candidateRevisionId],
          foreignColumns: [revisions.spaceId, revisions.itemId, revisions.id],
        }),
        index('knowledge_inbox_idx').on(t.spaceId, t.status, t.createdAt, t.id),
        check(
          'knowledge_proposal_state',
          sql`${t.status} in ('pending_review','changes_requested','accepted','rejected','released_internal')`
        ),
        check(
          'knowledge_proposal_hash',
          sql`${t.payloadHash} ~ '^[a-f0-9]{64}$'`
        ),
        check(
          'knowledge_proposal_reason',
          sql`length(btrim(${t.reason})) between 1 and 600`
        ),
        check(
          'knowledge_direct_candidate',
          sql`${t.status} <> 'released_internal' or ${t.submittedRevisionId} = ${t.candidateRevisionId}`
        ),
      ]
    )
    .enableRLS();

  const events = scope
    .table(
      'knowledge_events',
      {
        id: uuid().primaryKey().defaultRandom(),
        spaceId: uuid().notNull(),
        itemId: uuid().notNull(),
        revisionId: uuid().notNull(),
        proposalId: uuid(),
        actorMembershipId: uuid().notNull(),
        credentialId: uuid().references(() => credentials.id),
        event: text().notNull(),
        note: text(),
        createdAt: instant().notNull().defaultNow(),
      },
      (t) => [
        foreignKey({
          name: 'knowledge_event_actor',
          columns: [t.spaceId, t.actorMembershipId],
          foreignColumns: [memberships.spaceId, memberships.id],
        }),
        foreignKey({
          name: 'knowledge_event_revision',
          columns: [t.spaceId, t.itemId, t.revisionId],
          foreignColumns: [revisions.spaceId, revisions.itemId, revisions.id],
        }),
        foreignKey({
          name: 'knowledge_event_proposal',
          columns: [t.spaceId, t.itemId, t.proposalId],
          foreignColumns: [proposals.spaceId, proposals.itemId, proposals.id],
        }),
        check(
          'knowledge_event_kind',
          sql`${t.event} in ('submitted','released_internal','revised','changes_requested','accepted','rejected','withdrawn','restored')`
        ),
        check(
          'knowledge_event_note',
          sql`length(btrim(${t.note})) between 1 and 600`
        ),
        check(
          'knowledge_event_origin',
          sql`(${t.event} in ('restored','withdrawn')) = (${t.proposalId} is null)`
        ),
        index('knowledge_event_item_idx').on(t.spaceId, t.itemId, t.createdAt),
        index('knowledge_event_connection_idx').on(
          t.spaceId,
          t.credentialId,
          t.createdAt,
          t.id
        ),
      ]
    )
    .enableRLS();

  return { ...base, proposals, events };
}
