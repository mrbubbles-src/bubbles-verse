-- Run with a migration admin on a test database. Everything, including the
-- temporary profile, is rolled back by the exception block at the end.
do $test$
declare
  scope text;
  label text;
  writer text;
  reader text;
  profile_id text:=gen_random_uuid()::text;
  item text:=gen_random_uuid()::text;
  draft text:=gen_random_uuid()::text;
  app_id text;
  other_id text;
  visible integer;
  should_publish boolean;
  can_check_guest boolean:=has_table_privilege('anon','public.published_author_profiles','select');
begin
  insert into public.profiles(id,"authUserId","displayName",slug,email,role)
    values (profile_id,gen_random_uuid()::text,'Example',profile_id,'test@example.invalid','guest_author');
  insert into public.profile_social_links("profileId",platform,url)
    values (profile_id,'website','https://example.invalid');
  foreach scope in array array['coding_vault_dev','blog_dev','coding_vault_prod','blog_prod'] loop
    label:=case when scope like 'blog%' then 'blog' else 'vault' end;
    writer:='bv_'||replace(scope,'coding_','')||'_writer';
    reader:='bv_'||replace(scope,'coding_','')||'_reader';
    should_publish:=right(scope,5)='_prod';
    select id into strict app_id from public.app_modules where slug=label;
    select id into strict other_id from public.app_modules
      where slug=(case label when 'vault' then 'blog' else 'vault' end);

    execute format('set local role %I',writer);
    execute format('insert into %I.content_items (id, "appModuleId","contentType",title,slug,
      "editorContent","authorProfileId","createdByProfileId","updatedByProfileId")
      select id,$1,$2,''Example'',id,''{"blocks":[]}''::jsonb,$3,$3,$3 from unnest($4) as t(id)',scope)
      using app_id,case label when 'vault' then 'vault_entry' else 'blog_post' end,
            profile_id,array[item,draft];
    execute format('insert into %I.content_item_tags ("contentItemId",tag)
      values ($1,''public''),($2,''draft'')',scope) using item,draft;
    if label='vault' then
      execute format('insert into %I.vault_categories (id,name,slug) values ($1,$1,$1),($2,$2,$2)',scope)
        using item,draft;
      execute format('insert into %I.vault_entries ("contentItemId","primaryCategoryId")
        values ($1,$1),($2,$2)',scope) using item,draft;
    end if;
    begin
      execute format('update %I.content_items set "appModuleId"=$1 where id=$2',scope) using other_id,item;
      raise exception 'Wrong module accepted in %',scope;
    exception when insufficient_privilege then null;
    end;
    execute format('update %I.content_items set status=''published'' where id=$1',scope) using item;
    reset role;

    execute format('set local role %I',reader);
    execute format('select count(*) from %I.content_items where id=$1 or id=$2',scope)
      into visible using item,draft;
    if visible<>1 then raise exception 'Reader saw wrong number of items in %',scope; end if;
    execute format('select count(*) from %I.content_item_tags where "contentItemId"=$1 or "contentItemId"=$2',scope)
      into visible using item,draft;
    if visible<>1 then raise exception 'Draft tags leaked in %',scope; end if;
    if label='vault' then
      execute format('select count(*) from %I.vault_entries v join %I.vault_categories k
        on k.id=v."primaryCategoryId" join %I.content_items c on c.id=v."contentItemId"
        join public.profiles p on p.id=c."authorProfileId"
        where p.id=$1 and c.id=$2 and p."displayName"=''Example''',scope,scope,scope)
        into visible using profile_id,item;
      if visible<>1 then raise exception 'Article or display profile missing in %',scope; end if;
      execute format('select count(*) from %I.vault_categories where id=$1',scope) into visible using draft;
      if visible<>0 then raise exception 'Draft category leaked in %',scope; end if;
    end if;
    begin
      execute format('delete from %I.content_items where id=$1',scope) using item;
      raise exception 'Reader could delete in %',scope;
    exception when insufficient_privilege then null;
    end;
    reset role;

    if can_check_guest then
      set local role anon;
      if has_any_column_privilege(current_user,'public.profiles','select')
        or exists(select from public.published_author_profiles where id=profile_id) <> should_publish
        or exists(select from public.profile_social_links where "profileId"=profile_id) <> should_publish
      then raise exception 'Unexpected guest view for %',scope; end if;
      reset role;
    end if;
    execute format('set local role %I',writer);
    execute format('update %I.content_items set status=''draft'' where id=$1',scope) using item;
    reset role;
    if exists(select from public.published_author_profiles where id=profile_id)
    then raise exception 'Stale public author after withdrawal in %',scope; end if;
    execute format('set local role %I',reader);
    execute format('select count(*) from %I.content_items where id=$1',scope) into visible using item;
    if visible<>0 then raise exception 'Stale public article in %',scope; end if;
    reset role;

    execute format('set local role %I',writer);
    execute format('delete from %I.content_items where id in ($1,$2)',scope) using item,draft;
    execute format('select count(*) from %I.content_item_tags where "contentItemId" in ($1,$2)',scope)
      into visible using item,draft;
    if visible<>0 then raise exception 'Tag cascade failed in %',scope; end if;
    reset role;
  end loop;
  raise sqlstate 'BV001';
exception when sqlstate 'BV001' then null;
end
$test$;
