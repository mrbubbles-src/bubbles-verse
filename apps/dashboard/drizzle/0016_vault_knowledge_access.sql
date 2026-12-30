-- Keep this migration closed until a verified owner and dedicated server login
-- are provisioned separately. No inherited content grants or public functions.
create function private.knowledge_actor()
returns table (user_id uuid, provider_id text)
language sql stable security definer set search_path = '' as $$
  with ctx as (
    select nullif(current_setting('bubbles.knowledge_user',true),'') as uid,
           nullif(current_setting('bubbles.knowledge_session',true),'') as sid
  ), ids as (
    select case when pg_input_is_valid(uid,'uuid') then uid::uuid end as uid,
           case when pg_input_is_valid(sid,'uuid') then sid::uuid end as sid
    from ctx
  )
  select ids.uid, b.github_provider_id
  from ids cross join lateral private.dashboard_bound_login(ids.uid,ids.sid) b
  where nullif(current_setting('bubbles.knowledge_credential',true),'') is null
$$;
--> statement-breakpoint
revoke all on function private.knowledge_actor() from public, anon, authenticated, service_role;
--> statement-breakpoint

do $access$
declare
  area text;
  prefix text;
  reader text;
  manager text;
  helper text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    prefix := 'bv_' || replace(area,'coding_','') || '_knowledge_';
    reader := prefix || 'reader';
    manager := prefix || 'manager';
    execute format('create role %I nologin noinherit',reader);
    execute format('create role %I nologin noinherit',manager);
    execute format('grant usage on schema %I to %I,%I',area,reader,manager);

    -- These helpers always check the authenticated caller. They use fully
    -- qualified object names because the invoker may control the search path.
    execute format($f$
      create function %1$I.knowledge_is_owner() returns boolean
      language sql stable security definer set search_path = '' as $body$
        select exists (
          select 1 from private.knowledge_actor() a
          join %1$I.knowledge_owner o on o."authUserId"=a.user_id
            and o."githubProviderId"=a.provider_id
        )
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_readable_spaces() returns setof uuid
      language sql stable security definer rows 8 set search_path = '' as $body$
          select s.id from private.knowledge_actor() a
          join %1$I.space_memberships m on m."authUserId"=a.user_id
            and m."githubProviderId"=a.provider_id
          join %1$I.space_grants g on g."membershipId"=m.id
          join %1$I.knowledge_spaces s on s.id=m."spaceId"
          where s."archivedAt" is null and m."revokedAt" is null and g.action='read'
      $body$
    $f$,area);

    -- Only a verified owner can look up an already bound, active account.
    execute format($f$
      create function %1$I.knowledge_invitee(target uuid) returns text
      language sql stable security definer set search_path = '' as $body$
        select b.github_provider_id from private.dashboard_github_bindings b
        join private.dashboard_verified_github(target,null) v using (github_provider_id,github_username,email)
        where b.auth_user_id=target and %1$I.knowledge_is_owner()
      $body$
    $f$,area);

    -- Each owner receives a real membership. New agent grants will still
    -- need to name that membership explicitly.
    execute format($f$
      create function %1$I.knowledge_initial_member() returns trigger
      language plpgsql security definer set search_path = '' as $body$
      declare member_id uuid;
      begin
        insert into %1$I.space_memberships("spaceId","authUserId","githubProviderId")
          select new.id,"authUserId","githubProviderId" from %1$I.knowledge_owner
          returning id into member_id;
        if member_id is not null then
          insert into %1$I.space_grants("membershipId",action)
            select member_id,unnest(array['read','suggest','edit','review','release_internal']);
        end if;
        return new;
      end
      $body$
    $f$,area);
    execute format('create trigger owner_membership after insert on %1$I.knowledge_spaces
      for each row execute function %1$I.knowledge_initial_member()',area);
    foreach helper in array array['knowledge_is_owner()','knowledge_readable_spaces()',
                                 'knowledge_invitee(uuid)','knowledge_initial_member()'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area,helper);
    end loop;
    execute format('grant execute on function %I.knowledge_readable_spaces() to %I',area,reader);
    execute format('grant execute on function %1$I.knowledge_is_owner(), %1$I.knowledge_invitee(uuid) to %2$I',area,manager);

    -- Readers may see only active, explicitly shared spaces, the category tree
    -- and the exact revision selected for each internal release.
    execute format('grant select(id,name) on %I.knowledge_spaces to %I',area,reader);
    execute format('grant select(id,"spaceId","parentId",name,"sortOrder")
      on %I.space_categories to %I',area,reader);
    execute format('grant select("spaceId","itemId","revisionId","releasedAt")
      on %I.knowledge_releases to %I',area,reader);
    execute format('grant select(id,"spaceId","itemId","categoryId",title,description,"serializedContent",tags)
      on %I.knowledge_revisions to %I',area,reader);

    execute format('create policy readable on %1$I.knowledge_spaces for select to %2$I
      using (id in (select %1$I.knowledge_readable_spaces()))',area,reader);
    execute format('create policy readable on %1$I.space_categories for select to %2$I
      using ("spaceId" in (select %1$I.knowledge_readable_spaces()))',area,reader);
    execute format('create policy readable on %1$I.knowledge_releases for select to %2$I
      using ("spaceId" in (select %1$I.knowledge_readable_spaces()))',area,reader);
    execute format('create policy readable on %1$I.knowledge_revisions for select to %2$I
      using (exists (select 1 from %1$I.knowledge_releases r
        where r."revisionId"=knowledge_revisions.id and r."itemId"=knowledge_revisions."itemId"
          and r."spaceId"=knowledge_revisions."spaceId"))',area,reader);

    -- The management path never gets content, publishing or owner-table privileges.
    execute format('grant select,insert(name),update(name,"archivedAt")
      on %I.knowledge_spaces to %I',area,manager);
    execute format('grant select,insert("spaceId","parentId",name,"sortOrder"),update("parentId",name,"sortOrder")
      on %I.space_categories to %I',area,manager);
    execute format('grant select,insert("spaceId","authUserId","githubProviderId"),update("revokedAt")
      on %I.space_memberships to %I',area,manager);
    execute format('grant select,insert,delete on %I.space_grants to %I',area,manager);

    execute format('create policy manage_spaces on %1$I.knowledge_spaces for all to %2$I
      using ((select %1$I.knowledge_is_owner())) with check ((select %1$I.knowledge_is_owner()))',area,manager);
    execute format('create policy manage_tree on %1$I.space_categories for all to %2$I
      using ((select %1$I.knowledge_is_owner()))
      with check (exists (select 1 from %1$I.knowledge_spaces s where s.id="spaceId" and s."archivedAt" is null))',
      area,manager);

    execute format('create policy list_members on %1$I.space_memberships for select to %2$I
      using ((select %1$I.knowledge_is_owner()))',area,manager);
    execute format('create policy add_member on %1$I.space_memberships for insert to %2$I
      with check ("githubProviderId"=%1$I.knowledge_invitee("authUserId")
        and exists (select 1 from %1$I.knowledge_spaces s where s.id="spaceId" and s."archivedAt" is null))',
      area,manager);
    execute format($policy$
      create policy revoke_member on %1$I.space_memberships for update to %2$I
      using ((select %1$I.knowledge_is_owner()) and "revokedAt" is null
        and "authUserId" <> nullif(current_setting('bubbles.knowledge_user',true),'')::uuid)
      with check ((select %1$I.knowledge_is_owner()) and "revokedAt" is not null)
    $policy$,area,manager);
    execute format('create policy list_grants on %1$I.space_grants for select to %2$I
      using ((select %1$I.knowledge_is_owner()))',area,manager);
    execute format($policy$
      create policy add_grant on %1$I.space_grants for insert to %2$I
      with check (exists (select 1 from %1$I.space_memberships m
        join %1$I.knowledge_spaces s on s.id=m."spaceId"
        where m.id="membershipId" and m."revokedAt" is null and s."archivedAt" is null
          and m."authUserId" <> nullif(current_setting('bubbles.knowledge_user',true),'')::uuid))
    $policy$,area,manager);
    execute format($policy$
      create policy remove_grant on %1$I.space_grants for delete to %2$I
      using (exists (select 1 from %1$I.space_memberships m where m.id="membershipId"
        and m."authUserId" <> nullif(current_setting('bubbles.knowledge_user',true),'')::uuid))
    $policy$,area,manager);
  end loop;
end
$access$;
