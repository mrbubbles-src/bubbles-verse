-- Isolated test database, after 0014. Roll back the complete scenario.
do $test$
declare
  scope text;
  writer text;
  reader text;
  actor text;
  phase text;
  header regclass;
  author_id text := gen_random_uuid()::text;
  root_id text := gen_random_uuid()::text;
  child_id text := gen_random_uuid()::text;
  post_id text := gen_random_uuid()::text;
  app_id text;
  visible int;
begin
  insert into public.profiles(id,"authUserId","displayName",slug,email,role)
    values(author_id,gen_random_uuid()::text,'Example',author_id,'vault-header@example.invalid','guest_author');
  select id into strict app_id from public.app_modules where slug='vault';
  foreach scope in array array['coding_vault_dev','coding_vault_prod'] loop
    writer := 'bv_' || replace(scope,'coding_','') || '_writer';
    reader := 'bv_' || replace(scope,'coding_','') || '_reader';
    header := (scope || '.published_category_headers')::regclass;
    if not exists (select from pg_class where oid=header and reloptions @> array['security_barrier=true'])
      or (select array_agg(attname::text order by attnum) from pg_attribute
          where attrelid=header and attnum>0 and not attisdropped) <> array['id','name','slug','sortOrder','iconKey']
      or not has_column_privilege(reader,header,'iconKey','select')
      or has_column_privilege(reader,scope||'.vault_categories','description','select')
      or has_table_privilege(reader,header,'insert,update,delete')
    then raise exception 'Unexpected header rights in %',scope; end if;
    foreach actor in array array['anon','authenticated','service_role',
        case reader when 'bv_vault_dev_reader' then 'bv_vault_prod_reader' else 'bv_vault_dev_reader' end] loop
      if has_any_column_privilege(actor,header,'select,insert,update')
        or has_table_privilege(actor,header,'delete')
      then raise exception 'Unexpected header access for % in %',actor,scope; end if;
    end loop;

    execute format('set local role %I',writer);
    execute format('insert into %I.vault_categories (id,name,slug,"iconKey") values ($1,$1,$1,''react'')',scope)
      using root_id;
    execute format('insert into %I.vault_categories (id,name,slug,"parentId") values ($1,$1,$1,$2)',scope)
      using child_id,root_id;
    begin
      execute format('update %I.vault_categories set "iconKey"=''react'' where id=$1',scope) using child_id;
      raise exception 'A child could store an icon in %',scope;
    exception when check_violation then null;
    end;
    reset role;
    foreach phase in array array['empty','draft','published','withdrawn'] loop
      execute format('set local role %I',writer);
      if phase='draft' then
        execute format('insert into %I.content_items (id,"appModuleId","contentType",title,slug,
          "editorContent","authorProfileId","createdByProfileId","updatedByProfileId")
          select id,$1,''vault_entry'',id,id,''{"blocks":[]}''::jsonb,$2,$2,$2 from unnest($3) as t(id)',scope)
          using app_id,author_id,array[post_id,post_id||'-draft'];
        execute format('insert into %I.vault_entries("contentItemId","primaryCategoryId") values($1,$2),($3,$2)',scope)
          using post_id,child_id,post_id||'-draft';
      elsif phase='published' then
        execute format('update %I.content_items set status=''published'' where id=$1',scope) using post_id;
      elsif phase='withdrawn' then
        execute format('update %I.content_items set status=''draft'' where id=$1',scope) using post_id;
      end if;
      reset role;
      execute format('set local role %I',reader);
      execute format('select count(*) from %I.published_category_headers where id=$1 and "iconKey"=''react''',scope)
        into visible using root_id;
      if visible<>(phase='published')::int then raise exception 'Unexpected header for % in %',phase,scope; end if;
      execute format('select count(*) from %I.vault_categories where id in ($1,$2)',scope)
        into visible using root_id,child_id;
      if visible<>(phase='published')::int then raise exception 'Unexpected base access for % in %',phase,scope; end if;
      reset role;
    end loop;
  end loop;
  raise sqlstate 'BV001';
exception when sqlstate 'BV001' then null;
end
$test$;
