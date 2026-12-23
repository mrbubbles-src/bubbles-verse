-- Run after 0010. Fail if the card can ever read private columns or write to a source.
do $reader_check$
declare
  reader constant text := 'bv_author_card_reader';
  api_role text;
  source regclass;
begin
  if not exists(select from pg_roles where rolname=reader and not rolcanlogin
        and not rolinherit and not rolbypassrls and not rolsuper and not rolcreaterole and not rolcreatedb)
    or has_schema_privilege(reader,'private','create')
    or has_schema_privilege(reader,'public','create')
    or not exists(select from pg_class where oid='private.published_author_cards'::regclass
        and relowner=reader::regrole and 'security_barrier=true'=any(reloptions))
    or not exists(select from pg_class where oid='public.published_author_profiles'::regclass
        and 'security_invoker=true'=any(reloptions) and 'security_barrier=true'=any(reloptions))
    or (select count(*) from pg_policies where (schemaname,tablename,policyname) in (
         ('public','profiles','author_card_profiles'),
         ('coding_vault_prod','content_items','author_card_content'),
         ('blog_prod','content_items','author_card_content'))
         and roles=array[reader]::name[] and cmd='SELECT') <> 3
    or has_schema_privilege(reader,'coding_vault_dev','usage')
    or has_schema_privilege(reader,'blog_dev','usage')
    or has_any_column_privilege(reader,'coding_vault_dev.content_items','select')
    or has_any_column_privilege(reader,'blog_dev.content_items','select')
  then raise exception 'Unexpected author reader role or view configuration'; end if;

  foreach source in array array['public.profiles'::regclass,
      'coding_vault_prod.content_items'::regclass,'blog_prod.content_items'::regclass] loop
    if not exists(select from pg_class where oid=source and relrowsecurity)
      or has_table_privilege(reader,source,'insert,update,delete,truncate,trigger,references')
      or has_any_column_privilege(reader,source,'insert,update,references')
      or exists(select from pg_attribute where attrelid=source and attnum>0 and not attisdropped
           and has_column_privilege(reader,source,attname,'select') is distinct from
             case when source='public.profiles'::regclass
             then attname in ('id','displayName','slug','avatarUrl','bio')
             else attname in ('authorProfileId','status') end)
    then raise exception 'Incorrect source privileges for %',source; end if;
  end loop;
  foreach api_role in array array['anon','authenticated','service_role'] loop
    if pg_has_role(api_role,reader,'MEMBER')
      or has_table_privilege(api_role,'private.published_author_cards','select')
        is distinct from has_table_privilege(api_role,'public.published_author_profiles','select')
      or has_table_privilege(api_role,'private.published_author_cards','insert,update,delete')
    then raise exception 'Unexpected author card permissions for %', api_role; end if;
  end loop;
end
$reader_check$;
