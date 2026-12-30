import type { PgSchema } from 'drizzle-orm/pg-core';

import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  jsonb,
  primaryKey,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

import type { JsonValue } from '../schema';
import { defineInbox } from './inbox';
import { instant } from './spaces';

/** Public proposals contain independently authored copy. No references to internal items, categories or spaces. */
export function definePublications(scope: PgSchema) {
  const base = defineInbox(scope);
  const publicGrants = scope
    .table(
      'publication_grants',
      {
        credentialId: uuid()
          .notNull()
          .references(() => base.credentials.id),
        action: text({ enum: ['read', 'suggest'] }).notNull(),
      },
      (t) => [
        primaryKey({ columns: [t.credentialId, t.action] }),
        check(
          'publication_grant_action',
          sql`${t.action} in ('read','suggest')`
        ),
      ]
    )
    .enableRLS();

  const publicVersions = scope
    .table(
      'publication_versions',
      {
        id: uuid().primaryKey().defaultRandom(),
        proposalId: uuid().notNull(),
        previousId: uuid(),
        actorId: uuid().notNull(),
        document: jsonb().$type<JsonValue>().notNull(),
        createdAt: instant().notNull().defaultNow(),
      },
      (t) => [
        unique('publication_version_identity').on(t.proposalId, t.id),
        foreignKey({
          name: 'publication_previous',
          columns: [t.proposalId, t.previousId],
          foreignColumns: [t.proposalId, t.id],
        }),
        check('publication_not_self', sql`${t.previousId} <> ${t.id}`),
        check(
          'publication_version_document',
          sql`jsonb_typeof(${t.document})='object'
      and ${t.document} ?& array['articleType','title','description','markdown','tags','editorContent','serializedContent','categoryId','slug']
      and ${t.document} - array['articleType','title','description','markdown','tags','editorContent','serializedContent','categoryId','slug']::text[] = '{}'::jsonb
      and ${t.document}->>'articleType' in ('knowledge_article','development_insight')
      and jsonb_typeof(${t.document}->'editorContent'->'blocks') is not distinct from 'array'`
        ),
      ]
    )
    .enableRLS();

  const publicProposals = scope
    .table(
      'publication_proposals',
      {
        id: uuid().primaryKey(),
        credentialId: uuid()
          .notNull()
          .references(() => base.credentials.id),
        requestId: uuid().notNull(),
        payloadHash: text().notNull(),
        reason: text().notNull(),
        originalId: uuid().notNull(),
        candidateId: uuid().notNull(),
        // Existing public IDs are text. Editorial deletion must not delete private review records.
        itemId: text(),
        baseVersion: text(),
        status: text({ enum: ['pending_review', 'rejected', 'published'] })
          .notNull()
          .default('pending_review'),
        decidedBy: uuid(),
        decisionNote: text(),
        publishedItemId: text(),
        createdAt: instant().notNull().defaultNow(),
        updatedAt: instant().notNull().defaultNow(),
      },
      (t) => [
        unique('publication_retry').on(t.credentialId, t.requestId),
        foreignKey({
          name: 'publication_original',
          columns: [t.id, t.originalId],
          foreignColumns: [publicVersions.proposalId, publicVersions.id],
        }),
        foreignKey({
          name: 'publication_candidate',
          columns: [t.id, t.candidateId],
          foreignColumns: [publicVersions.proposalId, publicVersions.id],
        }),
        index('publication_inbox_idx').on(t.status, t.updatedAt, t.id),
        index('publication_live_idx').on(t.publishedItemId, t.updatedAt),
        check(
          'publication_submission_hash',
          sql`${t.payloadHash} ~ '^[0-9a-f]{64}$'`
        ),
        check(
          'publication_base',
          sql`(${t.itemId} is null)=(${t.baseVersion} is null) and (${t.baseVersion} is null or ${t.baseVersion} ~ '^[0-9a-f]{64}$')`
        ),
        check(
          'publication_state',
          sql`${t.status} in ('pending_review','rejected','published')
      and (${t.status}='pending_review')=(${t.decidedBy} is null)
      and (${t.status}='published')=(${t.publishedItemId} is not null)`
        ),
      ]
    )
    .enableRLS();
  return { ...base, publicGrants, publicVersions, publicProposals };
}
