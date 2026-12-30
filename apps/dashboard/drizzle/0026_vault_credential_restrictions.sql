ALTER TABLE "coding_vault_dev"."credential_events" DROP CONSTRAINT "credential_event_type";--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."credential_events" DROP CONSTRAINT "credential_event_target";--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."credential_events" DROP CONSTRAINT "credential_event_type";--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."credential_events" DROP CONSTRAINT "credential_event_target";--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."credential_events" ADD CONSTRAINT "credential_event_type" CHECK ("coding_vault_dev"."credential_events"."event" in ('issued','revoked','disabled','release_enabled','release_disabled','read_removed','suggest_removed'));--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."credential_events" ADD CONSTRAINT "credential_event_target" CHECK ("coding_vault_dev"."credential_events"."event" in ('read_removed','suggest_removed') or ("coding_vault_dev"."credential_events"."event" in ('release_enabled','release_disabled')) = ("coding_vault_dev"."credential_events"."membershipId" is not null));--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."credential_events" ADD CONSTRAINT "credential_event_type" CHECK ("coding_vault_prod"."credential_events"."event" in ('issued','revoked','disabled','release_enabled','release_disabled','read_removed','suggest_removed'));--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."credential_events" ADD CONSTRAINT "credential_event_target" CHECK ("coding_vault_prod"."credential_events"."event" in ('read_removed','suggest_removed') or ("coding_vault_prod"."credential_events"."event" in ('release_enabled','release_disabled')) = ("coding_vault_prod"."credential_events"."membershipId" is not null));
--> statement-breakpoint
-- Scope reduction is monotonic. Only the separate release switch can enable
-- direct internal publication, and only while a suggestion grant exists.
do $restrict$
declare area text; human text; helper text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    human := 'bv_' || replace(area,'coding_','') || '_knowledge_contributor';
    execute format($f$
      create function %1$I.knowledge_restrict(target uuid, space_id uuid, permission text) returns boolean
      language plpgsql security definer set search_path = '' as $body$
      declare caller record; conn record; member_id uuid;
      begin
        select * into caller from private.knowledge_actor();
        if not found or permission is null or permission not in ('read','suggest') then return false; end if;
        select * into conn from %1$I.knowledge_credentials c where c.id=target
          and (%1$I.knowledge_is_owner() or (c."authUserId",c."githubProviderId")=(caller.user_id,caller.provider_id))
          and c."revokedAt" is null and c."expiresAt">clock_timestamp() for update;
        if not found then return false; end if;
        if space_id is null then
          delete from %1$I.publication_grants where "credentialId"=target and action=permission;
          if not found then return false; end if;
        else
          perform 1 from %1$I.knowledge_spaces where id=space_id for update;
          select id into member_id from %1$I.space_memberships
            where "spaceId"=space_id and "revokedAt" is null
              and ("authUserId","githubProviderId")=(conn."authUserId",conn."githubProviderId");
          if not found then return false; end if;
          delete from %1$I.credential_grants where "credentialId"=target
            and "membershipId"=member_id and action=permission;
          if not found then return false; end if;
          if permission='suggest' then
            delete from %1$I.credential_grants where "credentialId"=target
              and "membershipId"=member_id and action='release_internal';
            if found then
              insert into %1$I.credential_events("credentialId","membershipId","actorId",event)
                values(target,member_id,caller.user_id,'release_disabled');
            end if;
          end if;
        end if;
        insert into %1$I.credential_events("credentialId","membershipId","actorId",event)
          values(target,member_id,caller.user_id,permission||'_removed');
        return true;
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_credential_history(target uuid, skip integer)
      returns jsonb language plpgsql stable security definer set search_path = '' as $body$
      begin
        if not %1$I.knowledge_is_owner() or not exists(select from %1$I.knowledge_credentials where id=target)
          then return null; end if;
        return coalesce((select jsonb_agg(log) from (
          select e.id,e.event,e."actorId",m."spaceId",e."membershipId",e."createdAt"
            from %1$I.credential_events e left join %1$I.space_memberships m on m.id=e."membershipId"
            where e."credentialId"=target order by e."createdAt" desc,e.id desc limit 50 offset skip
        ) log),'[]'::jsonb);
      end
      $body$
    $f$,area);
    foreach helper in array array['knowledge_restrict(uuid,uuid,text)','knowledge_credential_history(uuid,integer)'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area,helper);
      execute format('grant execute on function %I.%s to %I',area,helper,human);
    end loop;
  end loop;
end
$restrict$;
