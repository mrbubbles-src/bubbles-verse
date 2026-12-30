import type { PgSchema } from 'drizzle-orm/pg-core';

import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  text,
  uuid,
} from 'drizzle-orm/pg-core';

import { defineKnowledge } from './entries';
import { instant } from './spaces';

export function defineCredentials(scope: PgSchema) {
  const knowledge = defineKnowledge(scope);
  const credentials = scope
    .table(
      'knowledge_credentials',
      {
        id: uuid().primaryKey().defaultRandom(),
        authUserId: uuid().notNull(),
        githubProviderId: text().notNull(),
        label: text().notNull(),
        audience: text({ enum: ['api', 'mcp', 'mcp_oauth'] }).notNull(),
        digest: text().notNull().unique(),
        createdAt: instant().notNull().defaultNow(),
        expiresAt: instant().notNull(),
        revokedAt: instant(),
        lastUsedAt: instant(),
        windowStart: instant(),
        requestCount: integer().notNull().default(0),
      },
      (t) => [
        index('knowledge_credential_actor_idx').on(t.authUserId),
        check(
          'knowledge_credential_provider',
          sql`${t.githubProviderId} ~ '^[1-9][0-9]*$'`
        ),
        check(
          'knowledge_credential_label',
          sql`length(btrim(${t.label})) between 1 and 80`
        ),
        check(
          'knowledge_credential_audience',
          sql`${t.audience} in ('api','mcp','mcp_oauth')`
        ),
        check(
          'knowledge_credential_digest',
          sql`${t.digest} ~ '^[a-f0-9]{64}$'`
        ),
        check(
          'knowledge_credential_expiry',
          sql`${t.expiresAt} > ${t.createdAt} and ${t.expiresAt} <= ${t.createdAt} + interval '90 days'`
        ),
        check('knowledge_credential_requests', sql`${t.requestCount} >= 0`),
      ]
    )
    .enableRLS();

  // A re-invitation always produces a different membership ID.
  const credentialGrants = scope
    .table(
      'credential_grants',
      {
        credentialId: uuid()
          .notNull()
          .references(() => credentials.id),
        membershipId: uuid()
          .notNull()
          .references(() => knowledge.memberships.id),
        action: text({
          enum: ['read', 'suggest', 'release_internal'],
        }).notNull(),
      },
      (t) => [
        primaryKey({ columns: [t.credentialId, t.membershipId, t.action] }),
        check(
          'credential_grant_action',
          sql`${t.action} in ('read','suggest','release_internal')`
        ),
      ]
    )
    .enableRLS();

  const credentialEvents = scope
    .table(
      'credential_events',
      {
        id: uuid().primaryKey().defaultRandom(),
        credentialId: uuid()
          .notNull()
          .references(() => credentials.id),
        membershipId: uuid().references(() => knowledge.memberships.id),
        actorId: uuid().notNull(),
        event: text().notNull(),
        createdAt: instant().notNull().defaultNow(),
      },
      (t) => [
        index('credential_event_idx').on(t.credentialId, t.createdAt),
        check(
          'credential_event_type',
          sql`${t.event} in ('issued','revoked','disabled','release_enabled','release_disabled','read_removed','suggest_removed')`
        ),
        check(
          'credential_event_target',
          sql`${t.event} in ('read_removed','suggest_removed') or (${t.event} in ('release_enabled','release_disabled')) = (${t.membershipId} is not null)`
        ),
      ]
    )
    .enableRLS();

  return { ...knowledge, credentials, credentialGrants, credentialEvents };
}
