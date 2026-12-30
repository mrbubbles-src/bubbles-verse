CREATE TABLE "coding_vault_dev"."knowledge_references" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"itemId" uuid NOT NULL,
	"revisionId" uuid NOT NULL,
	"publicItemId" text NOT NULL,
	"publicRevisionId" text NOT NULL,
	"linkedByMembershipId" uuid NOT NULL,
	"linkedAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"removedByMembershipId" uuid,
	"removedAt" timestamp(3) with time zone,
	CONSTRAINT "reference_public_version" CHECK (length("coding_vault_dev"."knowledge_references"."publicItemId") between 1 and 200 and "coding_vault_dev"."knowledge_references"."publicRevisionId" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "reference_removal" CHECK (("coding_vault_dev"."knowledge_references"."removedAt" is null)=("coding_vault_dev"."knowledge_references"."removedByMembershipId" is null))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_references" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."knowledge_references" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spaceId" uuid NOT NULL,
	"itemId" uuid NOT NULL,
	"revisionId" uuid NOT NULL,
	"publicItemId" text NOT NULL,
	"publicRevisionId" text NOT NULL,
	"linkedByMembershipId" uuid NOT NULL,
	"linkedAt" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"removedByMembershipId" uuid,
	"removedAt" timestamp(3) with time zone,
	CONSTRAINT "reference_public_version" CHECK (length("coding_vault_prod"."knowledge_references"."publicItemId") between 1 and 200 and "coding_vault_prod"."knowledge_references"."publicRevisionId" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "reference_removal" CHECK (("coding_vault_prod"."knowledge_references"."removedAt" is null)=("coding_vault_prod"."knowledge_references"."removedByMembershipId" is null))
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_references" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_references" ADD CONSTRAINT "reference_private_revision" FOREIGN KEY ("spaceId","itemId","revisionId") REFERENCES "coding_vault_dev"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_references" ADD CONSTRAINT "reference_creator_space" FOREIGN KEY ("spaceId","linkedByMembershipId") REFERENCES "coding_vault_dev"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_references" ADD CONSTRAINT "reference_remover_space" FOREIGN KEY ("spaceId","removedByMembershipId") REFERENCES "coding_vault_dev"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_references" ADD CONSTRAINT "reference_private_revision" FOREIGN KEY ("spaceId","itemId","revisionId") REFERENCES "coding_vault_prod"."knowledge_revisions"("spaceId","itemId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_references" ADD CONSTRAINT "reference_creator_space" FOREIGN KEY ("spaceId","linkedByMembershipId") REFERENCES "coding_vault_prod"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_references" ADD CONSTRAINT "reference_remover_space" FOREIGN KEY ("spaceId","removedByMembershipId") REFERENCES "coding_vault_prod"."space_memberships"("spaceId","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reference_live_pair" ON "coding_vault_dev"."knowledge_references" USING btree ("spaceId","itemId","publicItemId") WHERE "coding_vault_dev"."knowledge_references"."removedAt" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "reference_live_pair" ON "coding_vault_prod"."knowledge_references" USING btree ("spaceId","itemId","publicItemId") WHERE "coding_vault_prod"."knowledge_references"."removedAt" is null;--> statement-breakpoint
-- An explicit, private reference binds two reviewed editions. No foreign key,
-- reverse lookup, write or trigger on the public content path reveals its existence.
do $links$
declare
  area text;
  human text;
  agent text;
  helper text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    human := 'bv_' || replace(area,'coding_','') || '_knowledge_contributor';
    agent := 'bv_' || replace(area,'coding_','') || '_knowledge_agent';
    execute format('revoke all on %I.knowledge_references from public,anon,authenticated,service_role,
      supabase_auth_admin,bv_author_card_reader,bv_vault_dev_writer,bv_vault_prod_writer,
      bv_vault_dev_reader,bv_vault_prod_reader,%I,%I',area,human,agent);
    execute format('create trigger immutable_reference before update of id,"spaceId","itemId","revisionId",
      "publicItemId","publicRevisionId","linkedAt","linkedByMembershipId" or delete on %I.knowledge_references
      for each row execute function private.deny_knowledge_mutation()',area);
    execute format('create trigger permanent_removal before update on %I.knowledge_references
      for each row when (old."removedAt" is not null) execute function private.deny_knowledge_mutation()',area);

    execute format($f$
      create function %1$I.knowledge_linked_articles(target uuid, article uuid) returns jsonb
      language plpgsql stable security definer set search_path = '' as $body$
      declare
        caller record;
        result jsonb;
      begin
        select * into caller from %1$I.knowledge_scopes() where target_id=target and 'read'=any(rights);
        if not found or (caller.key_id is not null and not exists(
          select from %1$I.knowledge_public_principal(array['read']) where key_id=caller.key_id))
          then return '[]'::jsonb; end if;
        select jsonb_agg(jsonb_build_object('itemId',v."itemId",'revisionId',v."revisionId",
          'title',v.title,'slug',v.slug,'articleType',v."articleType") order by v."itemId") into result
          from %1$I.knowledge_releases r
          join %1$I.knowledge_references l on (r."spaceId",r."itemId",r."revisionId")=(l."spaceId",l."itemId",l."revisionId")
          join lateral %1$I.knowledge_published(l."publicItemId") v on v."revisionId"=l."publicRevisionId"
          where r."spaceId"=target and r."itemId"=article and l."removedAt" is null;
        return coalesce(result,'[]'::jsonb);
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_reference_action(target uuid, article uuid, options jsonb) returns jsonb
      language plpgsql security definer set search_path = '' as $body$
      declare
        actor record;
        decision text := options->>'action';
        released uuid;
        external_id text;
        external_version text;
        candidate jsonb;
        link_id uuid;
      begin
        if not %1$I.knowledge_is_owner() then return jsonb_build_object('error','not_found'); end if;
        select * into actor from %1$I.knowledge_lock(target,array['read','edit']);
        if not found or actor.key_id is not null then return jsonb_build_object('error','not_found'); end if;
        if decision='unlink_public' then
          update %1$I.knowledge_references set "removedByMembershipId"=actor.member_id,"removedAt"=clock_timestamp()
            where "spaceId"=target and "itemId"=article and id=(options->>'referenceId')::uuid
              and "removedAt" is null returning id into link_id;
          if not found then return jsonb_build_object('error','not_found'); end if;
          return jsonb_build_object('referenceId',link_id,'removed',true);
        end if;

        select "revisionId" into released from %1$I.knowledge_releases
          where "spaceId"=target and "itemId"=article;
        if decision='list_references' then
          -- A stale reference remains removable but discloses no former public metadata.
          select jsonb_agg(jsonb_build_object('referenceId',l.id,'linkedAt',l."linkedAt",
            'article',case when v."itemId" is not null then jsonb_build_object(
              'itemId',v."itemId",'revisionId',v."revisionId",'slug',v.slug,'title',v.title) end)
            order by l."linkedAt",l.id) into candidate from %1$I.knowledge_references l
            left join lateral %1$I.knowledge_published(l."publicItemId") v
              on l."revisionId"=released and l."publicRevisionId"=v."revisionId"
            where l."spaceId"=target and l."itemId"=article and l."removedAt" is null;
          if released is null and candidate is null then return jsonb_build_object('error','not_found'); end if;
          return jsonb_build_object('references',coalesce(candidate,'[]'::jsonb));
        end if;
        if released is null then return jsonb_build_object('error','not_found'); end if;
        if decision='preview_reference' then
          select id into external_id from %1$I.content_items where status='published'
            and "contentType"='vault_entry' and slug=options->>'slug';
        elsif decision='link_public' then
          select id into external_id from %1$I.content_items where status='published'
            and "contentType"='vault_entry' and id=options->>'publicItemId' for share;
        else return jsonb_build_object('error','invalid'); end if;
        if external_id is null then return jsonb_build_object('error','not_found'); end if;
        select v."revisionId",jsonb_build_object('publicItemId',v."itemId",'publicRevisionId',v."revisionId",
          'currentRevisionId',released,'title',v.title,'slug',v.slug,'articleType',v."articleType")
          into external_version,candidate from %1$I.knowledge_published(external_id) v;
        if candidate is null then return jsonb_build_object('error','not_found'); end if;
        if decision='preview_reference' then return candidate; end if;
        if released is distinct from (options->>'currentRevisionId')::uuid
          or external_version is distinct from options->>'publicRevisionId'
          then return jsonb_build_object('error','conflict'); end if;

        -- The space lock serializes changes. A retry of the same pair is safe.
        select id into link_id from %1$I.knowledge_references where "spaceId"=target
          and "itemId"=article and "publicItemId"=external_id and "removedAt" is null
          and "revisionId"=released and "publicRevisionId"=external_version;
        if not found then
          if (select count(*) from %1$I.knowledge_references
            where "spaceId"=target and "itemId"=article and "removedAt" is null)>=8
            then return jsonb_build_object('error','conflict'); end if;
          insert into %1$I.knowledge_references("spaceId","itemId","revisionId","publicItemId",
            "publicRevisionId","linkedByMembershipId")
            values(target,article,released,external_id,external_version,actor.member_id) returning id into link_id;
        end if;
        return jsonb_build_object('referenceId',link_id);
      end
      $body$
    $f$,area);
    foreach helper in array array['knowledge_linked_articles(uuid,uuid)','knowledge_reference_action(uuid,uuid,jsonb)'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        supabase_auth_admin,bv_author_card_reader,bv_vault_dev_reader,bv_vault_prod_reader,
        bv_vault_dev_writer,bv_vault_prod_writer,%I,%I',area,helper,human,agent);
    end loop;
    execute format('grant execute on function %1$I.knowledge_reference_action(uuid,uuid,jsonb) to %2$I',area,human);
    execute format('grant execute on function %1$I.knowledge_linked_articles(uuid,uuid) to %2$I,%3$I',area,human,agent);
  end loop;
end
$links$;
