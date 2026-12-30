CREATE TABLE "coding_vault_dev"."credential_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"credentialId" uuid NOT NULL,
	"membershipId" uuid,
	"actorId" uuid NOT NULL,
	"event" text NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credential_event_type" CHECK ("coding_vault_dev"."credential_events"."event" in ('issued','revoked','disabled','release_enabled','release_disabled')),
	CONSTRAINT "credential_event_target" CHECK (("coding_vault_dev"."credential_events"."event" in ('release_enabled','release_disabled')) = ("coding_vault_dev"."credential_events"."membershipId" is not null))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."credential_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."credential_grants" (
	"credentialId" uuid NOT NULL,
	"membershipId" uuid NOT NULL,
	"action" text NOT NULL,
	CONSTRAINT "credential_grants_credentialId_membershipId_action_pk" PRIMARY KEY("credentialId","membershipId","action"),
	CONSTRAINT "credential_grant_action" CHECK ("coding_vault_dev"."credential_grants"."action" in ('read','suggest','release_internal'))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."credential_grants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."knowledge_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"authUserId" uuid NOT NULL,
	"githubProviderId" text NOT NULL,
	"label" text NOT NULL,
	"audience" text NOT NULL,
	"digest" text NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"expiresAt" timestamp(3) with time zone NOT NULL,
	"revokedAt" timestamp(3) with time zone,
	"lastUsedAt" timestamp(3) with time zone,
	"windowStart" timestamp(3) with time zone,
	"requestCount" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "knowledge_credentials_digest_unique" UNIQUE("digest"),
	CONSTRAINT "knowledge_credential_provider" CHECK ("coding_vault_dev"."knowledge_credentials"."githubProviderId" ~ '^[1-9][0-9]*$'),
	CONSTRAINT "knowledge_credential_label" CHECK (length(btrim("coding_vault_dev"."knowledge_credentials"."label")) between 1 and 80),
	CONSTRAINT "knowledge_credential_audience" CHECK ("coding_vault_dev"."knowledge_credentials"."audience" in ('api','mcp')),
	CONSTRAINT "knowledge_credential_digest" CHECK ("coding_vault_dev"."knowledge_credentials"."digest" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "knowledge_credential_expiry" CHECK ("coding_vault_dev"."knowledge_credentials"."expiresAt" > "coding_vault_dev"."knowledge_credentials"."createdAt" and "coding_vault_dev"."knowledge_credentials"."expiresAt" <= "coding_vault_dev"."knowledge_credentials"."createdAt" + interval '90 days'),
	CONSTRAINT "knowledge_credential_requests" CHECK ("coding_vault_dev"."knowledge_credentials"."requestCount" >= 0)
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_credentials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."knowledge_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"itemId" uuid NOT NULL,
	"revisionId" uuid NOT NULL,
	"proposalId" uuid,
	"actorMembershipId" uuid NOT NULL,
	"credentialId" uuid,
	"event" text NOT NULL,
	"note" text,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_event_kind" CHECK ("coding_vault_dev"."knowledge_events"."event" in ('submitted','released_internal','revised','changes_requested','accepted','rejected','withdrawn','restored')),
	CONSTRAINT "knowledge_event_note" CHECK (length(btrim("coding_vault_dev"."knowledge_events"."note")) between 1 and 600),
	CONSTRAINT "knowledge_event_origin" CHECK (("coding_vault_dev"."knowledge_events"."event" in ('restored','withdrawn')) = ("coding_vault_dev"."knowledge_events"."proposalId" is null))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."knowledge_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"itemId" uuid NOT NULL,
	"submittedRevisionId" uuid NOT NULL,
	"candidateRevisionId" uuid NOT NULL,
	"submittedByMembershipId" uuid NOT NULL,
	"credentialId" uuid,
	"requestId" uuid NOT NULL,
	"payloadHash" text NOT NULL,
	"reason" text NOT NULL,
	"status" text NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_proposal_identity" UNIQUE("spaceId","itemId","id"),
	CONSTRAINT "knowledge_proposal_retry" UNIQUE NULLS NOT DISTINCT("submittedByMembershipId","credentialId","requestId"),
	CONSTRAINT "knowledge_proposal_state" CHECK ("coding_vault_dev"."knowledge_proposals"."status" in ('pending_review','changes_requested','accepted','rejected','released_internal')),
	CONSTRAINT "knowledge_proposal_hash" CHECK ("coding_vault_dev"."knowledge_proposals"."payloadHash" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "knowledge_proposal_reason" CHECK (length(btrim("coding_vault_dev"."knowledge_proposals"."reason")) between 1 and 600),
	CONSTRAINT "knowledge_direct_candidate" CHECK ("coding_vault_dev"."knowledge_proposals"."status" <> 'released_internal' or "coding_vault_dev"."knowledge_proposals"."submittedRevisionId" = "coding_vault_dev"."knowledge_proposals"."candidateRevisionId")
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_proposals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."credential_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"credentialId" uuid NOT NULL,
	"membershipId" uuid,
	"actorId" uuid NOT NULL,
	"event" text NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credential_event_type" CHECK ("coding_vault_prod"."credential_events"."event" in ('issued','revoked','disabled','release_enabled','release_disabled')),
	CONSTRAINT "credential_event_target" CHECK (("coding_vault_prod"."credential_events"."event" in ('release_enabled','release_disabled')) = ("coding_vault_prod"."credential_events"."membershipId" is not null))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."credential_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."credential_grants" (
	"credentialId" uuid NOT NULL,
	"membershipId" uuid NOT NULL,
	"action" text NOT NULL,
	CONSTRAINT "credential_grants_credentialId_membershipId_action_pk" PRIMARY KEY("credentialId","membershipId","action"),
	CONSTRAINT "credential_grant_action" CHECK ("coding_vault_prod"."credential_grants"."action" in ('read','suggest','release_internal'))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."credential_grants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."knowledge_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"authUserId" uuid NOT NULL,
	"githubProviderId" text NOT NULL,
	"label" text NOT NULL,
	"audience" text NOT NULL,
	"digest" text NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"expiresAt" timestamp(3) with time zone NOT NULL,
	"revokedAt" timestamp(3) with time zone,
	"lastUsedAt" timestamp(3) with time zone,
	"windowStart" timestamp(3) with time zone,
	"requestCount" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "knowledge_credentials_digest_unique" UNIQUE("digest"),
	CONSTRAINT "knowledge_credential_provider" CHECK ("coding_vault_prod"."knowledge_credentials"."githubProviderId" ~ '^[1-9][0-9]*$'),
	CONSTRAINT "knowledge_credential_label" CHECK (length(btrim("coding_vault_prod"."knowledge_credentials"."label")) between 1 and 80),
	CONSTRAINT "knowledge_credential_audience" CHECK ("coding_vault_prod"."knowledge_credentials"."audience" in ('api','mcp')),
	CONSTRAINT "knowledge_credential_digest" CHECK ("coding_vault_prod"."knowledge_credentials"."digest" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "knowledge_credential_expiry" CHECK ("coding_vault_prod"."knowledge_credentials"."expiresAt" > "coding_vault_prod"."knowledge_credentials"."createdAt" and "coding_vault_prod"."knowledge_credentials"."expiresAt" <= "coding_vault_prod"."knowledge_credentials"."createdAt" + interval '90 days'),
	CONSTRAINT "knowledge_credential_requests" CHECK ("coding_vault_prod"."knowledge_credentials"."requestCount" >= 0)
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_credentials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."knowledge_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"itemId" uuid NOT NULL,
	"revisionId" uuid NOT NULL,
	"proposalId" uuid,
	"actorMembershipId" uuid NOT NULL,
	"credentialId" uuid,
	"event" text NOT NULL,
	"note" text,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_event_kind" CHECK ("coding_vault_prod"."knowledge_events"."event" in ('submitted','released_internal','revised','changes_requested','accepted','rejected','withdrawn','restored')),
	CONSTRAINT "knowledge_event_note" CHECK (length(btrim("coding_vault_prod"."knowledge_events"."note")) between 1 and 600),
	CONSTRAINT "knowledge_event_origin" CHECK (("coding_vault_prod"."knowledge_events"."event" in ('restored','withdrawn')) = ("coding_vault_prod"."knowledge_events"."proposalId" is null))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."knowledge_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"itemId" uuid NOT NULL,
	"submittedRevisionId" uuid NOT NULL,
	"candidateRevisionId" uuid NOT NULL,
	"submittedByMembershipId" uuid NOT NULL,
	"credentialId" uuid,
	"requestId" uuid NOT NULL,
	"payloadHash" text NOT NULL,
	"reason" text NOT NULL,
	"status" text NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_proposal_identity" UNIQUE("spaceId","itemId","id"),
	CONSTRAINT "knowledge_proposal_retry" UNIQUE NULLS NOT DISTINCT("submittedByMembershipId","credentialId","requestId"),
	CONSTRAINT "knowledge_proposal_state" CHECK ("coding_vault_prod"."knowledge_proposals"."status" in ('pending_review','changes_requested','accepted','rejected','released_internal')),
	CONSTRAINT "knowledge_proposal_hash" CHECK ("coding_vault_prod"."knowledge_proposals"."payloadHash" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "knowledge_proposal_reason" CHECK (length(btrim("coding_vault_prod"."knowledge_proposals"."reason")) between 1 and 600),
	CONSTRAINT "knowledge_direct_candidate" CHECK ("coding_vault_prod"."knowledge_proposals"."status" <> 'released_internal' or "coding_vault_prod"."knowledge_proposals"."submittedRevisionId" = "coding_vault_prod"."knowledge_proposals"."candidateRevisionId")
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_proposals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."credential_events" ADD CONSTRAINT "credential_events_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_dev"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."credential_events" ADD CONSTRAINT "credential_events_membershipId_space_memberships_id_fk" FOREIGN KEY ("membershipId") REFERENCES "coding_vault_dev"."space_memberships"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."credential_grants" ADD CONSTRAINT "credential_grants_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_dev"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."credential_grants" ADD CONSTRAINT "credential_grants_membershipId_space_memberships_id_fk" FOREIGN KEY ("membershipId") REFERENCES "coding_vault_dev"."space_memberships"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_events" ADD CONSTRAINT "knowledge_events_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_dev"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_events" ADD CONSTRAINT "knowledge_event_actor" FOREIGN KEY ("spaceId","actorMembershipId") REFERENCES "coding_vault_dev"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_events" ADD CONSTRAINT "knowledge_event_revision" FOREIGN KEY ("spaceId","itemId","revisionId") REFERENCES "coding_vault_dev"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_events" ADD CONSTRAINT "knowledge_event_proposal" FOREIGN KEY ("spaceId","itemId","proposalId") REFERENCES "coding_vault_dev"."knowledge_proposals"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_proposals" ADD CONSTRAINT "knowledge_proposals_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_dev"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_proposals" ADD CONSTRAINT "knowledge_proposal_author" FOREIGN KEY ("spaceId","submittedByMembershipId") REFERENCES "coding_vault_dev"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_proposals" ADD CONSTRAINT "knowledge_original_revision" FOREIGN KEY ("spaceId","itemId","submittedRevisionId") REFERENCES "coding_vault_dev"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_proposals" ADD CONSTRAINT "knowledge_candidate_revision" FOREIGN KEY ("spaceId","itemId","candidateRevisionId") REFERENCES "coding_vault_dev"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."credential_events" ADD CONSTRAINT "credential_events_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_prod"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."credential_events" ADD CONSTRAINT "credential_events_membershipId_space_memberships_id_fk" FOREIGN KEY ("membershipId") REFERENCES "coding_vault_prod"."space_memberships"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."credential_grants" ADD CONSTRAINT "credential_grants_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_prod"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."credential_grants" ADD CONSTRAINT "credential_grants_membershipId_space_memberships_id_fk" FOREIGN KEY ("membershipId") REFERENCES "coding_vault_prod"."space_memberships"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_events" ADD CONSTRAINT "knowledge_events_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_prod"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_events" ADD CONSTRAINT "knowledge_event_actor" FOREIGN KEY ("spaceId","actorMembershipId") REFERENCES "coding_vault_prod"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_events" ADD CONSTRAINT "knowledge_event_revision" FOREIGN KEY ("spaceId","itemId","revisionId") REFERENCES "coding_vault_prod"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_events" ADD CONSTRAINT "knowledge_event_proposal" FOREIGN KEY ("spaceId","itemId","proposalId") REFERENCES "coding_vault_prod"."knowledge_proposals"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_proposals" ADD CONSTRAINT "knowledge_proposals_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_prod"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_proposals" ADD CONSTRAINT "knowledge_proposal_author" FOREIGN KEY ("spaceId","submittedByMembershipId") REFERENCES "coding_vault_prod"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_proposals" ADD CONSTRAINT "knowledge_original_revision" FOREIGN KEY ("spaceId","itemId","submittedRevisionId") REFERENCES "coding_vault_prod"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_proposals" ADD CONSTRAINT "knowledge_candidate_revision" FOREIGN KEY ("spaceId","itemId","candidateRevisionId") REFERENCES "coding_vault_prod"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "credential_event_idx" ON "coding_vault_dev"."credential_events" USING btree ("credentialId","createdAt");--> statement-breakpoint
CREATE INDEX "knowledge_credential_actor_idx" ON "coding_vault_dev"."knowledge_credentials" USING btree ("authUserId");--> statement-breakpoint
CREATE INDEX "knowledge_event_item_idx" ON "coding_vault_dev"."knowledge_events" USING btree ("spaceId","itemId","createdAt");--> statement-breakpoint
CREATE INDEX "knowledge_event_connection_idx" ON "coding_vault_dev"."knowledge_events" USING btree ("spaceId","credentialId","createdAt","id");--> statement-breakpoint
CREATE INDEX "knowledge_inbox_idx" ON "coding_vault_dev"."knowledge_proposals" USING btree ("spaceId","status","createdAt","id");--> statement-breakpoint
CREATE INDEX "credential_event_idx" ON "coding_vault_prod"."credential_events" USING btree ("credentialId","createdAt");--> statement-breakpoint
CREATE INDEX "knowledge_credential_actor_idx" ON "coding_vault_prod"."knowledge_credentials" USING btree ("authUserId");--> statement-breakpoint
CREATE INDEX "knowledge_event_item_idx" ON "coding_vault_prod"."knowledge_events" USING btree ("spaceId","itemId","createdAt");--> statement-breakpoint
CREATE INDEX "knowledge_event_connection_idx" ON "coding_vault_prod"."knowledge_events" USING btree ("spaceId","credentialId","createdAt","id");--> statement-breakpoint
CREATE INDEX "knowledge_inbox_idx" ON "coding_vault_prod"."knowledge_proposals" USING btree ("spaceId","status","createdAt","id");
--> statement-breakpoint
do $protect$
declare
  area text;
  relation text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    foreach relation in array array['knowledge_proposals','knowledge_credentials',
      'credential_grants','credential_events','knowledge_events'] loop
      execute format('revoke all on %I.%I from public,anon,authenticated,service_role,
        supabase_auth_admin,bv_author_card_reader,bv_vault_dev_writer,bv_vault_prod_writer,
        bv_vault_dev_reader,bv_vault_prod_reader',area,relation);
    end loop;
    foreach relation in array array['credential_events','knowledge_events'] loop
      execute format('create trigger immutable before update or delete on %I.%I
        for each row execute function private.deny_knowledge_mutation()',area,relation);
    end loop;
    execute format('create trigger stable_receipt before update of id,"spaceId","itemId",
      "submittedRevisionId","submittedByMembershipId","credentialId","requestId","payloadHash",reason,"createdAt"
      or delete on %I.knowledge_proposals for each row execute function private.deny_knowledge_mutation()',area);
    execute format('create trigger stable_decision before update on %I.knowledge_proposals
      for each row when (old.status in (''accepted'',''released_internal'',''rejected''))
      execute function private.deny_knowledge_mutation()',area);
    execute format('create trigger stable_credential before update of id,"authUserId","githubProviderId",
      audience,digest,"createdAt","expiresAt" or delete on %I.knowledge_credentials
      for each row execute function private.deny_knowledge_mutation()',area);
    execute format('create trigger permanent_revocation before update on %I.knowledge_credentials
      for each row when (old."revokedAt" is not null) execute function private.deny_knowledge_mutation()',area);
  end loop;
end
$protect$;
