CREATE TABLE "coding_vault_dev"."publication_grants" (
	"credentialId" uuid NOT NULL,
	"action" text NOT NULL,
	CONSTRAINT "publication_grants_credentialId_action_pk" PRIMARY KEY("credentialId","action"),
	CONSTRAINT "publication_grant_action" CHECK ("coding_vault_dev"."publication_grants"."action" in ('read','suggest'))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."publication_grants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."publication_proposals" (
	"id" uuid PRIMARY KEY NOT NULL,
	"credentialId" uuid NOT NULL,
	"requestId" uuid NOT NULL,
	"payloadHash" text NOT NULL,
	"reason" text NOT NULL,
	"originalId" uuid NOT NULL,
	"candidateId" uuid NOT NULL,
	"itemId" text,
	"baseVersion" text,
	"status" text DEFAULT 'pending_review' NOT NULL,
	"decidedBy" uuid,
	"decisionNote" text,
	"publishedItemId" text,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publication_retry" UNIQUE("credentialId","requestId"),
	CONSTRAINT "publication_submission_hash" CHECK ("coding_vault_dev"."publication_proposals"."payloadHash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "publication_base" CHECK (("coding_vault_dev"."publication_proposals"."itemId" is null)=("coding_vault_dev"."publication_proposals"."baseVersion" is null) and ("coding_vault_dev"."publication_proposals"."baseVersion" is null or "coding_vault_dev"."publication_proposals"."baseVersion" ~ '^[0-9a-f]{64}$')),
	CONSTRAINT "publication_state" CHECK ("coding_vault_dev"."publication_proposals"."status" in ('pending_review','rejected','published')
      and ("coding_vault_dev"."publication_proposals"."status"='pending_review')=("coding_vault_dev"."publication_proposals"."decidedBy" is null)
      and ("coding_vault_dev"."publication_proposals"."status"='published')=("coding_vault_dev"."publication_proposals"."publishedItemId" is not null))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."publication_proposals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_dev"."publication_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposalId" uuid NOT NULL,
	"previousId" uuid,
	"actorId" uuid NOT NULL,
	"document" jsonb NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publication_version_identity" UNIQUE("proposalId","id"),
	CONSTRAINT "publication_not_self" CHECK ("coding_vault_dev"."publication_versions"."previousId" <> "coding_vault_dev"."publication_versions"."id"),
	CONSTRAINT "publication_version_document" CHECK (jsonb_typeof("coding_vault_dev"."publication_versions"."document")='object'
      and "coding_vault_dev"."publication_versions"."document" ?& array['articleType','title','description','markdown','tags','editorContent','serializedContent','categoryId','slug']
      and "coding_vault_dev"."publication_versions"."document" - array['articleType','title','description','markdown','tags','editorContent','serializedContent','categoryId','slug']::text[] = '{}'::jsonb
      and "coding_vault_dev"."publication_versions"."document"->>'articleType' in ('knowledge_article','development_insight')
      and jsonb_typeof("coding_vault_dev"."publication_versions"."document"->'editorContent'->'blocks') is not distinct from 'array')
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."publication_versions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."publication_grants" (
	"credentialId" uuid NOT NULL,
	"action" text NOT NULL,
	CONSTRAINT "publication_grants_credentialId_action_pk" PRIMARY KEY("credentialId","action"),
	CONSTRAINT "publication_grant_action" CHECK ("coding_vault_prod"."publication_grants"."action" in ('read','suggest'))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."publication_grants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."publication_proposals" (
	"id" uuid PRIMARY KEY NOT NULL,
	"credentialId" uuid NOT NULL,
	"requestId" uuid NOT NULL,
	"payloadHash" text NOT NULL,
	"reason" text NOT NULL,
	"originalId" uuid NOT NULL,
	"candidateId" uuid NOT NULL,
	"itemId" text,
	"baseVersion" text,
	"status" text DEFAULT 'pending_review' NOT NULL,
	"decidedBy" uuid,
	"decisionNote" text,
	"publishedItemId" text,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publication_retry" UNIQUE("credentialId","requestId"),
	CONSTRAINT "publication_submission_hash" CHECK ("coding_vault_prod"."publication_proposals"."payloadHash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "publication_base" CHECK (("coding_vault_prod"."publication_proposals"."itemId" is null)=("coding_vault_prod"."publication_proposals"."baseVersion" is null) and ("coding_vault_prod"."publication_proposals"."baseVersion" is null or "coding_vault_prod"."publication_proposals"."baseVersion" ~ '^[0-9a-f]{64}$')),
	CONSTRAINT "publication_state" CHECK ("coding_vault_prod"."publication_proposals"."status" in ('pending_review','rejected','published')
      and ("coding_vault_prod"."publication_proposals"."status"='pending_review')=("coding_vault_prod"."publication_proposals"."decidedBy" is null)
      and ("coding_vault_prod"."publication_proposals"."status"='published')=("coding_vault_prod"."publication_proposals"."publishedItemId" is not null))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."publication_proposals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."publication_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposalId" uuid NOT NULL,
	"previousId" uuid,
	"actorId" uuid NOT NULL,
	"document" jsonb NOT NULL,
	"createdAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publication_version_identity" UNIQUE("proposalId","id"),
	CONSTRAINT "publication_not_self" CHECK ("coding_vault_prod"."publication_versions"."previousId" <> "coding_vault_prod"."publication_versions"."id"),
	CONSTRAINT "publication_version_document" CHECK (jsonb_typeof("coding_vault_prod"."publication_versions"."document")='object'
      and "coding_vault_prod"."publication_versions"."document" ?& array['articleType','title','description','markdown','tags','editorContent','serializedContent','categoryId','slug']
      and "coding_vault_prod"."publication_versions"."document" - array['articleType','title','description','markdown','tags','editorContent','serializedContent','categoryId','slug']::text[] = '{}'::jsonb
      and "coding_vault_prod"."publication_versions"."document"->>'articleType' in ('knowledge_article','development_insight')
      and jsonb_typeof("coding_vault_prod"."publication_versions"."document"->'editorContent'->'blocks') is not distinct from 'array')
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."publication_versions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."publication_grants" ADD CONSTRAINT "publication_grants_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_dev"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."publication_proposals" ADD CONSTRAINT "publication_proposals_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_dev"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."publication_proposals" ADD CONSTRAINT "publication_original" FOREIGN KEY ("id","originalId") REFERENCES "coding_vault_dev"."publication_versions"("proposalId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."publication_proposals" ADD CONSTRAINT "publication_candidate" FOREIGN KEY ("id","candidateId") REFERENCES "coding_vault_dev"."publication_versions"("proposalId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."publication_versions" ADD CONSTRAINT "publication_previous" FOREIGN KEY ("proposalId","previousId") REFERENCES "coding_vault_dev"."publication_versions"("proposalId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."publication_grants" ADD CONSTRAINT "publication_grants_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_prod"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."publication_proposals" ADD CONSTRAINT "publication_proposals_credentialId_knowledge_credentials_id_fk" FOREIGN KEY ("credentialId") REFERENCES "coding_vault_prod"."knowledge_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."publication_proposals" ADD CONSTRAINT "publication_original" FOREIGN KEY ("id","originalId") REFERENCES "coding_vault_prod"."publication_versions"("proposalId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."publication_proposals" ADD CONSTRAINT "publication_candidate" FOREIGN KEY ("id","candidateId") REFERENCES "coding_vault_prod"."publication_versions"("proposalId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."publication_versions" ADD CONSTRAINT "publication_previous" FOREIGN KEY ("proposalId","previousId") REFERENCES "coding_vault_prod"."publication_versions"("proposalId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "publication_inbox_idx" ON "coding_vault_dev"."publication_proposals" USING btree ("status","updatedAt","id");--> statement-breakpoint
CREATE INDEX "publication_live_idx" ON "coding_vault_dev"."publication_proposals" USING btree ("publishedItemId","updatedAt");--> statement-breakpoint
CREATE INDEX "publication_inbox_idx" ON "coding_vault_prod"."publication_proposals" USING btree ("status","updatedAt","id");--> statement-breakpoint
CREATE INDEX "publication_live_idx" ON "coding_vault_prod"."publication_proposals" USING btree ("publishedItemId","updatedAt");
--> statement-breakpoint
-- No privileged role transfer from the website or the existing human editor.
do $publications$
declare
  area text;
  relation text;
  helper text;
  human text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    human := 'bv_' || replace(area,'coding_','') || '_knowledge_contributor';
    foreach relation in array array['publication_grants','publication_versions','publication_proposals'] loop
      execute format('revoke all on %I.%I from public,anon,authenticated,service_role,
        supabase_auth_admin,bv_author_card_reader,bv_vault_dev_writer,bv_vault_prod_writer,
        bv_vault_dev_reader,bv_vault_prod_reader',area,relation);
    end loop;
    execute format('create trigger immutable before update or delete on %I.publication_versions
      for each row execute function private.deny_knowledge_mutation()',area);
    execute format('create trigger stable_public_submission before update of id,"credentialId","requestId",
      "payloadHash",reason,"originalId","itemId","baseVersion","createdAt" or delete on %I.publication_proposals
      for each row execute function private.deny_knowledge_mutation()',area);
    execute format('create trigger final_public_decision before update on %I.publication_proposals
      for each row when (old.status<>''pending_review'') execute function private.deny_knowledge_mutation()',area);

    -- Only the pinned owner with active Dashboard ownership may handle public agent proposals.
    execute format($f$
      create function %1$I.knowledge_public_owner() returns uuid
      language sql stable security definer set search_path = '' as $body$
        select a.user_id from private.knowledge_actor() a
          join lateral private.dashboard_verified_github(a.user_id,null) v on v.github_provider_id=a.provider_id
          where %1$I.knowledge_is_owner() and v.user_role='owner'
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_public_principal(needed text[])
      returns table(key_id uuid,user_id uuid,rights text[])
      language sql stable security definer set search_path = '' as $body$
        select c.key_id,c.user_id,array_agg(g.action order by g.action)
          from %1$I.knowledge_connection() c
          join %1$I.publication_grants g on g."credentialId"=c.key_id
          join lateral private.dashboard_verified_github(c.user_id,null) v on v.github_provider_id=c.provider_id
          where current_setting('bubbles.knowledge_authenticated',true)=c.key_id::text
            and (g.action='read' or (v.user_role='owner' and exists(
              select from %1$I.knowledge_owner o where o."authUserId"=c.user_id and o."githubProviderId"=c.provider_id)))
          group by c.key_id,c.user_id having array_agg(g.action) @> needed
      $body$
    $f$,area);

    -- Public rights are explicit, even on credentials belonging to the owner.
    -- A public-only key never needs an internal space.
    execute format($f$
      create function %1$I.knowledge_issue_public(target uuid, purpose text, channel text, proof text,
        days integer, assignments jsonb, public_actions text[]) returns timestamptz
      language plpgsql security definer set search_path = '' as $body$
      declare
        caller record;
        expiry timestamptz;
      begin
        select * into caller from private.knowledge_actor();
        if not found or days not between 1 and 90 or cardinality(public_actions) not between 1 and 2
          or not (public_actions <@ array['read','suggest']) or
          ('suggest'=any(public_actions) and %1$I.knowledge_public_owner() is null)
          then return null; end if;
        if jsonb_array_length(assignments)>0 then
          expiry := %1$I.knowledge_issue(target,purpose,channel,proof,days,assignments);
          if expiry is null then return null; end if;
        else
          perform pg_advisory_xact_lock(hashtextextended('vault:%1$I:'||caller.user_id::text,0));
          if not exists(select from private.knowledge_actor()) then return null; end if;
          if (select count(*) from %1$I.knowledge_credentials where "authUserId"=caller.user_id
              and "revokedAt" is null and "expiresAt">clock_timestamp()) >= 12
            then raise exception 'Connection limit reached' using errcode='23514'; end if;
          insert into %1$I.knowledge_credentials(id,"authUserId","githubProviderId",label,audience,digest,"expiresAt")
            values(target,caller.user_id,caller.provider_id,purpose,channel,proof,now()+make_interval(days=>days))
            returning "expiresAt" into expiry;
          insert into %1$I.credential_events("credentialId","actorId",event)
            values(target,caller.user_id,'issued');
        end if;
        insert into %1$I.publication_grants("credentialId",action) select target,unnest(public_actions);
        return expiry;
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_public_actions(target uuid) returns text[]
      language sql stable security definer set search_path = '' as $body$
        select array(select g.action from private.knowledge_actor() a
          join %1$I.knowledge_credentials c on c.id=target
          join %1$I.publication_grants g on g."credentialId"=c.id
          where (c."authUserId",c."githubProviderId")=(a.user_id,a.provider_id)
            or %1$I.knowledge_is_owner() order by g.action)
      $body$
    $f$,area);

    foreach helper in array array['knowledge_public_owner()','knowledge_public_principal(text[])',
      'knowledge_issue_public(uuid,text,text,text,integer,jsonb,text[])','knowledge_public_actions(uuid)'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area,helper);
    end loop;
    execute format('grant execute on function %1$I.knowledge_issue_public(uuid,text,text,text,integer,jsonb,text[]),
      %1$I.knowledge_public_actions(uuid) to %2$I',area,human);
  end loop;
end
$publications$;
