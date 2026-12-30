CREATE TABLE "coding_vault_dev"."space_grants" (
	"membershipId" uuid NOT NULL,
	"action" text NOT NULL,
	CONSTRAINT "space_grants_membershipId_action_pk" PRIMARY KEY("membershipId","action"),
	CONSTRAINT "space_grant_action" CHECK ("coding_vault_dev"."space_grants"."action" in ('read','suggest','edit','review','release_internal'))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."space_grants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."knowledge_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"authorMembershipId" uuid NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_item_identity" UNIQUE("spaceId","id")
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."space_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"authUserId" uuid NOT NULL,
	"githubProviderId" text NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"revokedAt" timestamp(3) with time zone,
	CONSTRAINT "space_membership_identity" UNIQUE("spaceId","id"),
	CONSTRAINT "space_member_provider" CHECK ("coding_vault_dev"."space_memberships"."githubProviderId" ~ '^[1-9][0-9]*$')
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."space_memberships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."knowledge_owner" (
	"singleton" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"authUserId" uuid NOT NULL,
	"githubProviderId" text NOT NULL,
	CONSTRAINT "knowledge_single_owner" CHECK ("coding_vault_dev"."knowledge_owner"."singleton"),
	CONSTRAINT "knowledge_owner_provider" CHECK ("coding_vault_dev"."knowledge_owner"."githubProviderId" ~ '^[1-9][0-9]*$')
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_owner" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."knowledge_releases" (
	"itemId" uuid PRIMARY KEY NOT NULL,
	"spaceId" uuid NOT NULL,
	"revisionId" uuid NOT NULL,
	"releasedByMembershipId" uuid NOT NULL,
	"releasedAt" timestamp(3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_releases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."knowledge_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"itemId" uuid NOT NULL,
	"baseRevisionId" uuid,
	"categoryId" uuid,
	"createdByMembershipId" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"editorContent" jsonb NOT NULL,
	"serializedContent" text NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"sources" text[] DEFAULT '{}'::text[] NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_revision_identity" UNIQUE("spaceId","itemId","id"),
	CONSTRAINT "knowledge_revision_not_self" CHECK ("coding_vault_dev"."knowledge_revisions"."id" <> "coding_vault_dev"."knowledge_revisions"."baseRevisionId"),
	CONSTRAINT "knowledge_revision_title" CHECK (length(btrim("coding_vault_dev"."knowledge_revisions"."title")) between 1 and 200),
	CONSTRAINT "knowledge_revision_document" CHECK (jsonb_typeof("coding_vault_dev"."knowledge_revisions"."editorContent"->'blocks') is not distinct from 'array'),
	CONSTRAINT "knowledge_revision_body" CHECK (length(btrim("coding_vault_dev"."knowledge_revisions"."serializedContent")) > 0)
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_revisions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."space_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"name" text NOT NULL,
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"parentId" uuid,
	"isRoot" boolean GENERATED ALWAYS AS ("parentId" is null) STORED,
	"requiresRoot" boolean GENERATED ALWAYS AS (true) STORED,
	CONSTRAINT "space_category_identity" UNIQUE("spaceId","id"),
	CONSTRAINT "space_category_root" UNIQUE("spaceId","id","isRoot"),
	CONSTRAINT "space_category_name" CHECK (length(btrim("coding_vault_dev"."space_categories"."name")) between 1 and 120 and btrim("coding_vault_dev"."space_categories"."name") = "coding_vault_dev"."space_categories"."name"),
	CONSTRAINT "space_category_position" CHECK ("coding_vault_dev"."space_categories"."sortOrder" >= 0)
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."space_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."knowledge_spaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"archivedAt" timestamp(3) with time zone,
	CONSTRAINT "knowledge_space_name" CHECK (length(btrim("coding_vault_dev"."knowledge_spaces"."name")) between 1 and 120 and btrim("coding_vault_dev"."knowledge_spaces"."name") = "coding_vault_dev"."knowledge_spaces"."name")
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_spaces" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."space_grants" (
	"membershipId" uuid NOT NULL,
	"action" text NOT NULL,
	CONSTRAINT "space_grants_membershipId_action_pk" PRIMARY KEY("membershipId","action"),
	CONSTRAINT "space_grant_action" CHECK ("coding_vault_prod"."space_grants"."action" in ('read','suggest','edit','review','release_internal'))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."space_grants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."knowledge_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"authorMembershipId" uuid NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_item_identity" UNIQUE("spaceId","id")
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."space_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"authUserId" uuid NOT NULL,
	"githubProviderId" text NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"revokedAt" timestamp(3) with time zone,
	CONSTRAINT "space_membership_identity" UNIQUE("spaceId","id"),
	CONSTRAINT "space_member_provider" CHECK ("coding_vault_prod"."space_memberships"."githubProviderId" ~ '^[1-9][0-9]*$')
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."space_memberships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."knowledge_owner" (
	"singleton" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"authUserId" uuid NOT NULL,
	"githubProviderId" text NOT NULL,
	CONSTRAINT "knowledge_single_owner" CHECK ("coding_vault_prod"."knowledge_owner"."singleton"),
	CONSTRAINT "knowledge_owner_provider" CHECK ("coding_vault_prod"."knowledge_owner"."githubProviderId" ~ '^[1-9][0-9]*$')
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_owner" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."knowledge_releases" (
	"itemId" uuid PRIMARY KEY NOT NULL,
	"spaceId" uuid NOT NULL,
	"revisionId" uuid NOT NULL,
	"releasedByMembershipId" uuid NOT NULL,
	"releasedAt" timestamp(3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_releases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."knowledge_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"itemId" uuid NOT NULL,
	"baseRevisionId" uuid,
	"categoryId" uuid,
	"createdByMembershipId" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"editorContent" jsonb NOT NULL,
	"serializedContent" text NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"sources" text[] DEFAULT '{}'::text[] NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_revision_identity" UNIQUE("spaceId","itemId","id"),
	CONSTRAINT "knowledge_revision_not_self" CHECK ("coding_vault_prod"."knowledge_revisions"."id" <> "coding_vault_prod"."knowledge_revisions"."baseRevisionId"),
	CONSTRAINT "knowledge_revision_title" CHECK (length(btrim("coding_vault_prod"."knowledge_revisions"."title")) between 1 and 200),
	CONSTRAINT "knowledge_revision_document" CHECK (jsonb_typeof("coding_vault_prod"."knowledge_revisions"."editorContent"->'blocks') is not distinct from 'array'),
	CONSTRAINT "knowledge_revision_body" CHECK (length(btrim("coding_vault_prod"."knowledge_revisions"."serializedContent")) > 0)
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_revisions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."space_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"name" text NOT NULL,
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"parentId" uuid,
	"isRoot" boolean GENERATED ALWAYS AS ("parentId" is null) STORED,
	"requiresRoot" boolean GENERATED ALWAYS AS (true) STORED,
	CONSTRAINT "space_category_identity" UNIQUE("spaceId","id"),
	CONSTRAINT "space_category_root" UNIQUE("spaceId","id","isRoot"),
	CONSTRAINT "space_category_name" CHECK (length(btrim("coding_vault_prod"."space_categories"."name")) between 1 and 120 and btrim("coding_vault_prod"."space_categories"."name") = "coding_vault_prod"."space_categories"."name"),
	CONSTRAINT "space_category_position" CHECK ("coding_vault_prod"."space_categories"."sortOrder" >= 0)
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."space_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."knowledge_spaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"archivedAt" timestamp(3) with time zone,
	CONSTRAINT "knowledge_space_name" CHECK (length(btrim("coding_vault_prod"."knowledge_spaces"."name")) between 1 and 120 and btrim("coding_vault_prod"."knowledge_spaces"."name") = "coding_vault_prod"."knowledge_spaces"."name")
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_spaces" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."space_grants" ADD CONSTRAINT "space_grants_membershipId_space_memberships_id_fk" FOREIGN KEY ("membershipId") REFERENCES "coding_vault_dev"."space_memberships"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_items" ADD CONSTRAINT "knowledge_author_space" FOREIGN KEY ("spaceId","authorMembershipId") REFERENCES "coding_vault_dev"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."space_memberships" ADD CONSTRAINT "space_memberships_spaceId_knowledge_spaces_id_fk" FOREIGN KEY ("spaceId") REFERENCES "coding_vault_dev"."knowledge_spaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_releases" ADD CONSTRAINT "knowledge_release_revision" FOREIGN KEY ("spaceId","itemId","revisionId") REFERENCES "coding_vault_dev"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_releases" ADD CONSTRAINT "knowledge_release_actor" FOREIGN KEY ("spaceId","releasedByMembershipId") REFERENCES "coding_vault_dev"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_revisions" ADD CONSTRAINT "knowledge_revision_item" FOREIGN KEY ("spaceId","itemId") REFERENCES "coding_vault_dev"."knowledge_items"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_revisions" ADD CONSTRAINT "knowledge_revision_author" FOREIGN KEY ("spaceId","createdByMembershipId") REFERENCES "coding_vault_dev"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_revisions" ADD CONSTRAINT "knowledge_revision_category" FOREIGN KEY ("spaceId","categoryId") REFERENCES "coding_vault_dev"."space_categories"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_revisions" ADD CONSTRAINT "knowledge_revision_base" FOREIGN KEY ("spaceId","itemId","baseRevisionId") REFERENCES "coding_vault_dev"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."space_categories" ADD CONSTRAINT "space_categories_spaceId_knowledge_spaces_id_fk" FOREIGN KEY ("spaceId") REFERENCES "coding_vault_dev"."knowledge_spaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."space_categories" ADD CONSTRAINT "space_category_parent" FOREIGN KEY ("spaceId","parentId","requiresRoot") REFERENCES "coding_vault_dev"."space_categories"("spaceId","id","isRoot") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."space_grants" ADD CONSTRAINT "space_grants_membershipId_space_memberships_id_fk" FOREIGN KEY ("membershipId") REFERENCES "coding_vault_prod"."space_memberships"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_items" ADD CONSTRAINT "knowledge_author_space" FOREIGN KEY ("spaceId","authorMembershipId") REFERENCES "coding_vault_prod"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."space_memberships" ADD CONSTRAINT "space_memberships_spaceId_knowledge_spaces_id_fk" FOREIGN KEY ("spaceId") REFERENCES "coding_vault_prod"."knowledge_spaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_releases" ADD CONSTRAINT "knowledge_release_revision" FOREIGN KEY ("spaceId","itemId","revisionId") REFERENCES "coding_vault_prod"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_releases" ADD CONSTRAINT "knowledge_release_actor" FOREIGN KEY ("spaceId","releasedByMembershipId") REFERENCES "coding_vault_prod"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_revisions" ADD CONSTRAINT "knowledge_revision_item" FOREIGN KEY ("spaceId","itemId") REFERENCES "coding_vault_prod"."knowledge_items"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_revisions" ADD CONSTRAINT "knowledge_revision_author" FOREIGN KEY ("spaceId","createdByMembershipId") REFERENCES "coding_vault_prod"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_revisions" ADD CONSTRAINT "knowledge_revision_category" FOREIGN KEY ("spaceId","categoryId") REFERENCES "coding_vault_prod"."space_categories"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_revisions" ADD CONSTRAINT "knowledge_revision_base" FOREIGN KEY ("spaceId","itemId","baseRevisionId") REFERENCES "coding_vault_prod"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."space_categories" ADD CONSTRAINT "space_categories_spaceId_knowledge_spaces_id_fk" FOREIGN KEY ("spaceId") REFERENCES "coding_vault_prod"."knowledge_spaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."space_categories" ADD CONSTRAINT "space_category_parent" FOREIGN KEY ("spaceId","parentId","requiresRoot") REFERENCES "coding_vault_prod"."space_categories"("spaceId","id","isRoot") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "space_active_member_idx" ON "coding_vault_dev"."space_memberships" USING btree ("authUserId","spaceId") WHERE "coding_vault_dev"."space_memberships"."revokedAt" is null;--> statement-breakpoint
CREATE INDEX "knowledge_releases_space_idx" ON "coding_vault_dev"."knowledge_releases" USING btree ("spaceId","itemId");--> statement-breakpoint
CREATE INDEX "knowledge_revision_category_idx" ON "coding_vault_dev"."knowledge_revisions" USING btree ("spaceId","categoryId");--> statement-breakpoint
CREATE UNIQUE INDEX "space_root_name_idx" ON "coding_vault_dev"."space_categories" USING btree ("spaceId",lower("name")) WHERE "coding_vault_dev"."space_categories"."parentId" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "space_child_name_idx" ON "coding_vault_dev"."space_categories" USING btree ("spaceId","parentId",lower("name")) WHERE "coding_vault_dev"."space_categories"."parentId" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_space_name_idx" ON "coding_vault_dev"."knowledge_spaces" USING btree (lower("name")) WHERE "coding_vault_dev"."knowledge_spaces"."archivedAt" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "space_active_member_idx" ON "coding_vault_prod"."space_memberships" USING btree ("authUserId","spaceId") WHERE "coding_vault_prod"."space_memberships"."revokedAt" is null;--> statement-breakpoint
CREATE INDEX "knowledge_releases_space_idx" ON "coding_vault_prod"."knowledge_releases" USING btree ("spaceId","itemId");--> statement-breakpoint
CREATE INDEX "knowledge_revision_category_idx" ON "coding_vault_prod"."knowledge_revisions" USING btree ("spaceId","categoryId");--> statement-breakpoint
CREATE UNIQUE INDEX "space_root_name_idx" ON "coding_vault_prod"."space_categories" USING btree ("spaceId",lower("name")) WHERE "coding_vault_prod"."space_categories"."parentId" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "space_child_name_idx" ON "coding_vault_prod"."space_categories" USING btree ("spaceId","parentId",lower("name")) WHERE "coding_vault_prod"."space_categories"."parentId" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_space_name_idx" ON "coding_vault_prod"."knowledge_spaces" USING btree (lower("name")) WHERE "coding_vault_prod"."knowledge_spaces"."archivedAt" is null;
--> statement-breakpoint
-- No inherited Supabase or legacy application grants, even with custom default privileges.
create function private.deny_knowledge_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Immutable knowledge record' using errcode = '23514';
end
$$;
--> statement-breakpoint
revoke all on function private.deny_knowledge_mutation() from public, anon, authenticated, service_role;
--> statement-breakpoint
do $protect$
declare
  area text;
  relation text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    foreach relation in array array[
      'knowledge_owner','knowledge_spaces','space_categories','space_memberships',
      'space_grants','knowledge_items','knowledge_revisions','knowledge_releases'
    ] loop
      execute format('revoke all on %I.%I from public, anon, authenticated, service_role,
        supabase_auth_admin, bv_author_card_reader, bv_vault_dev_writer, bv_vault_prod_writer,
        bv_vault_dev_reader, bv_vault_prod_reader', area, relation);
    end loop;
    foreach relation in array array['knowledge_items','knowledge_revisions'] loop
      execute format('create trigger immutable before update or delete on %I.%I
        for each row execute function private.deny_knowledge_mutation()', area, relation);
    end loop;
    execute format('create trigger stable_category before update of id, "spaceId" on %I.space_categories
      for each row execute function private.deny_knowledge_mutation()', area);
    execute format('create trigger stable_membership before update of id, "spaceId", "authUserId", "githubProviderId"
      or delete on %I.space_memberships for each row execute function private.deny_knowledge_mutation()', area);
    execute format('create trigger permanent_revocation before update on %I.space_memberships
      for each row when (old."revokedAt" is not null) execute function private.deny_knowledge_mutation()', area);
  end loop;
end
$protect$;
