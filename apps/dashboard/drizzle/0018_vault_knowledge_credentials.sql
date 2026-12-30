-- A session can delegate a strict subset of its memberships. The agent login
-- cannot select any base table, invoke session commands or change grants.
do $access$
declare
  area text;
  prefix text;
  human text;
  agent text;
  helper text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    prefix := 'bv_' || replace(area,'coding_','') || '_knowledge_';
    human := prefix || 'contributor';
    agent := prefix || 'agent';
    execute format('create role %I nologin noinherit',human);
    execute format('create role %I nologin noinherit',agent);
    execute format('grant usage on schema %I to %I,%I',area,human,agent);

    execute format($f$
      create function %1$I.knowledge_connection()
      returns table(key_id uuid,user_id uuid,provider_id text)
      language sql stable security definer set search_path = '' as $body$
        select c.id,c."authUserId",c."githubProviderId"
        from %1$I.knowledge_credentials c
        join private.dashboard_github_bindings b on b.auth_user_id=c."authUserId"
          and b.github_provider_id=c."githubProviderId"
        join lateral private.dashboard_verified_github(c."authUserId",null) v
          on (v.github_provider_id,v.github_username,v.email)=(b.github_provider_id,b.github_username,b.email)
        where current_setting('role')=%2$L
          and nullif(current_setting('bubbles.knowledge_user',true),'') is null
          and nullif(current_setting('bubbles.knowledge_session',true),'') is null
          and c.id=nullif(current_setting('bubbles.knowledge_credential',true),'')::uuid
          and c.digest=current_setting('bubbles.knowledge_proof',true)
          and c.audience=current_setting('bubbles.knowledge_audience',true)
          and c."revokedAt" is null and c."expiresAt">clock_timestamp()
      $body$
    $f$,area,agent);

    -- A successful authorization holds the connection lock through the operation.
    -- All requests by this identity also share a bounded per-minute budget.
    execute format($f$
      create function %1$I.knowledge_authenticate() returns text
      language plpgsql security definer set search_path = '' as $body$
      declare
        caller record;
        busy boolean;
        stamp timestamptz;
      begin
        select * into caller from %1$I.knowledge_connection();
        if not found then return 'unauthorized'; end if;
        perform pg_advisory_xact_lock(hashtextextended('vault:%1$I:'||caller.user_id::text,0));
        perform 1 from %1$I.knowledge_credentials where id=caller.key_id for update;
        if not exists(select from %1$I.knowledge_connection()) then return 'unauthorized'; end if;
        stamp := clock_timestamp();
        select coalesce(sum("requestCount"),0)>=180
          or coalesce(max("requestCount") filter(where id=caller.key_id),0)>=60 into busy
          from %1$I.knowledge_credentials
          where "authUserId"=caller.user_id and "windowStart" > stamp - interval '1 minute';
        if busy then return 'rate_limited'; end if;
        update %1$I.knowledge_credentials set
          "lastUsedAt"=stamp,
          "requestCount"=case when "windowStart">stamp-interval '1 minute' then "requestCount"+1 else 1 end,
          "windowStart"=case when "windowStart">stamp-interval '1 minute' then "windowStart" else stamp end
          where id=caller.key_id;
        perform set_config('bubbles.knowledge_authenticated',caller.key_id::text,true);
        return 'ready';
      end
      $body$
    $f$,area);

    -- Public website roles have no access to this function. Unknown role,
    -- expired session, foreign membership or missing connection grant yields no row.
    execute format($f$
      create function %1$I.knowledge_scopes()
      returns table(target_id uuid,member_id uuid,key_id uuid,rights text[])
      language sql stable security definer rows 8 set search_path = '' as $body$
        with principal as (
          select a.user_id,a.provider_id,null::uuid as key_id
            from private.knowledge_actor() a where current_setting('role')=%2$L
          union all
          select c.user_id,c.provider_id,c.key_id from %1$I.knowledge_connection() c
            where current_setting('bubbles.knowledge_authenticated',true)=c.key_id::text
        )
        select s.id,m.id,p.key_id,array_agg(g.action order by g.action)
          from principal p
          join %1$I.space_memberships m on m."authUserId"=p.user_id and m."githubProviderId"=p.provider_id
          join %1$I.knowledge_spaces s on s.id=m."spaceId"
          join %1$I.space_grants g on g."membershipId"=m.id
          where s."archivedAt" is null and m."revokedAt" is null and
            (p.key_id is null or exists(select from %1$I.credential_grants cg
              where cg."credentialId"=p.key_id and cg."membershipId"=m.id and cg.action=g.action))
          group by s.id,m.id,p.key_id
      $body$
    $f$,area,human);

    -- Issuance is self-service and starts without direct release. Lock all
    -- requested spaces in a stable order and validate against the current grants.
    execute format($f$
      create function %1$I.knowledge_issue(target uuid, purpose text, channel text, proof text,
        days integer, assignments jsonb) returns timestamptz
      language plpgsql security definer set search_path = '' as $body$
      declare
        caller record;
        grant_row record;
        expiry timestamptz;
      begin
        select * into caller from private.knowledge_actor();
        if not found or days not between 1 and 90 or jsonb_array_length(assignments) not between 1 and 16
          then return null; end if;
        perform pg_advisory_xact_lock(hashtextextended('vault:%1$I:'||caller.user_id::text,0));
        if (select count(*) from %1$I.knowledge_credentials where "authUserId"=caller.user_id
            and "revokedAt" is null and "expiresAt">clock_timestamp()) >= 12
          then raise exception 'Connection limit reached' using errcode='23514'; end if;
        perform 1 from %1$I.knowledge_spaces s join %1$I.knowledge_scopes() p on s.id=p.target_id
          where s.id in (select (x->>'spaceId')::uuid from jsonb_array_elements(assignments) x)
          order by s.id for update of s;
        insert into %1$I.knowledge_credentials(id,"authUserId","githubProviderId",label,audience,digest,"expiresAt")
          values(target,caller.user_id,caller.provider_id,purpose,channel,proof,now()+make_interval(days=>days))
          returning "expiresAt" into expiry;
        for grant_row in select (x->>'spaceId')::uuid as space_id,
          array(select jsonb_array_elements_text(x->'actions')) as actions
          from jsonb_array_elements(assignments) x loop
          if cardinality(grant_row.actions) not between 1 and 2
             or not (grant_row.actions <@ array['read','suggest']) then
            raise exception 'Unsupported grant' using errcode='42501';
          end if;
          insert into %1$I.credential_grants("credentialId","membershipId",action)
            select target,member_id,unnest(grant_row.actions)
            from %1$I.knowledge_scopes() where target_id=grant_row.space_id and rights @> grant_row.actions;
          if not found then raise exception 'Missing grant' using errcode='42501'; end if;
        end loop;
        insert into %1$I.credential_events("credentialId","actorId",event)
          values(target,caller.user_id,'issued');
        return expiry;
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_set_release(target uuid, space_id uuid, enabled boolean) returns boolean
      language plpgsql security definer set search_path = '' as $body$
      declare
        caller record;
        conn record;
        grant_id uuid;
      begin
        select * into caller from private.knowledge_actor();
        if not found or enabled is null then return false; end if;
        select * into conn from %1$I.knowledge_credentials c where c.id=target
          and (%1$I.knowledge_is_owner() or (not enabled and
            (c."authUserId",c."githubProviderId")=(caller.user_id,caller.provider_id)))
          and c."revokedAt" is null and c."expiresAt">clock_timestamp() for update;
        if not found then return false; end if;
        perform 1 from %1$I.knowledge_spaces where id=space_id for update;
        select m.id into grant_id from %1$I.space_memberships m
          join %1$I.credential_grants cg on cg."membershipId"=m.id
          where m."spaceId"=space_id and m."revokedAt" is null
          and (m."authUserId",m."githubProviderId")=(conn."authUserId",conn."githubProviderId")
          and cg."credentialId"=target and cg.action='suggest';
        if not found then return false; end if;
        if enabled then
          if not %1$I.knowledge_is_owner() or not exists(
            select from %1$I.knowledge_spaces s join %1$I.space_grants g on g."membershipId"=grant_id
            where s.id=space_id and s."archivedAt" is null and g.action in ('suggest','release_internal')
            having count(*)=2) then return false; end if;
          insert into %1$I.credential_grants values(target,grant_id,'release_internal') on conflict do nothing;
        else
          delete from %1$I.credential_grants where "credentialId"=target
            and "membershipId"=grant_id and action='release_internal';
        end if;
        if found then
          insert into %1$I.credential_events("credentialId","membershipId","actorId",event)
            values(target,grant_id,caller.user_id,case when enabled then 'release_enabled' else 'release_disabled' end);
        end if;
        return true;
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_revoke(target uuid) returns boolean
      language plpgsql security definer set search_path = '' as $body$
      declare caller record;
      begin
        select * into caller from private.knowledge_actor();
        if not found then return false; end if;
        update %1$I.knowledge_credentials c set "revokedAt"=clock_timestamp()
          where c.id=target and c."revokedAt" is null and (%1$I.knowledge_is_owner() or
            (c."authUserId",c."githubProviderId")=(caller.user_id,caller.provider_id));
        if not found then return false; end if;
        insert into %1$I.credential_events("credentialId","actorId",event)
          values(target,caller.user_id,'revoked');
        return true;
      end
      $body$
    $f$,area);

    -- Only the owner may ask for connections belonging to another user.
    execute format($f$
      create function %1$I.knowledge_credentials_for(account uuid)
      returns table(id uuid,label text,audience text,"createdAt" timestamptz,"expiresAt" timestamptz,
        "lastUsedAt" timestamptz,"revokedAt" timestamptz,assignments jsonb)
      language sql stable security definer set search_path = '' as $body$
        select c.id,c.label,c.audience,c."createdAt",c."expiresAt",c."lastUsedAt",c."revokedAt",
          coalesce((select jsonb_agg(row_to_json(assignment) order by assignment."spaceId") from (
            select m."spaceId",array_agg(g.action order by g.action) as actions
              from %1$I.credential_grants g join %1$I.space_memberships m on m.id=g."membershipId"
              join %1$I.knowledge_spaces s on s.id=m."spaceId"
              where g."credentialId"=c.id and m."revokedAt" is null and s."archivedAt" is null
                and (m."authUserId",m."githubProviderId")=(c."authUserId",c."githubProviderId")
              group by m."spaceId"
          ) assignment),'[]'::jsonb)
        from private.knowledge_actor() a join %1$I.knowledge_credentials c
          on c."authUserId"=coalesce(account,a.user_id)
          and ((c."authUserId",c."githubProviderId")=(a.user_id,a.provider_id) or %1$I.knowledge_is_owner())
        order by (c."revokedAt" is null and c."expiresAt">now()) desc,c."createdAt" desc,c.id limit 100
      $body$
    $f$,area);

    foreach helper in array array['knowledge_connection()','knowledge_authenticate()','knowledge_scopes()',
      'knowledge_issue(uuid,text,text,text,integer,jsonb)','knowledge_set_release(uuid,uuid,boolean)',
      'knowledge_revoke(uuid)','knowledge_credentials_for(uuid)'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area,helper);
    end loop;
    execute format('grant execute on function %I.knowledge_authenticate() to %I',area,agent);
    execute format('grant execute on function %I.knowledge_scopes() to %I,%I',area,human,agent);
    execute format('grant execute on function %1$I.knowledge_issue(uuid,text,text,text,integer,jsonb),
      %1$I.knowledge_set_release(uuid,uuid,boolean),%1$I.knowledge_revoke(uuid),
      %1$I.knowledge_credentials_for(uuid) to %2$I',area,human);
  end loop;
end
$access$;
--> statement-breakpoint

-- Invalidate existing keys before disabling or unbinding an account. No triggers
-- on managed Auth tables. A new invitation cannot reactivate these credentials.
create function private.knowledge_disable_credentials() returns trigger
language plpgsql security definer set search_path = '' as $body$
declare
  account uuid;
  area text;
begin
  if tg_op='DELETE' then
    account := old.auth_user_id;
  else
    select auth_user_id into account from private.dashboard_github_bindings
      where github_username=old.github_username and email=old.email;
  end if;
  if account is not null then
    foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
      perform pg_advisory_xact_lock(hashtextextended('vault:'||area||':'||account::text,0));
      execute format('with disabled as (
          update %1$I.knowledge_credentials set "revokedAt"=clock_timestamp()
          where "authUserId"=$1 and "revokedAt" is null returning id
        ) insert into %1$I.credential_events("credentialId","actorId",event)
          select id,$1,''disabled'' from disabled',area) using account;
    end loop;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end
$body$;
--> statement-breakpoint
revoke all on function private.knowledge_disable_credentials() from public,anon,authenticated,service_role;
--> statement-breakpoint
create trigger knowledge_disable before update of dashboard_access on private.dashboard_github_allowlist
  for each row when (old.dashboard_access and not new.dashboard_access)
  execute function private.knowledge_disable_credentials();
--> statement-breakpoint
create trigger knowledge_unbind before delete on private.dashboard_github_bindings
  for each row execute function private.knowledge_disable_credentials();
