-- Read-only catalogue assertions. Run after the current migrations as the migration owner.
do $checks$
declare
  scope text;
  other_scope text;
  actor text;
  writer text;
  reader text;
  rel regclass;
  table_name text;
  expected text[];
  protected_tables constant text[]:=array['knowledge_owner','knowledge_spaces',
    'space_categories','space_memberships','space_grants','knowledge_items',
    'knowledge_revisions','knowledge_releases','knowledge_references','knowledge_credentials','credential_grants',
    'credential_events','knowledge_proposals','knowledge_events',
    'publication_grants','publication_versions','publication_proposals'];
  scopes constant text[]:=array['coding_vault_dev','coding_vault_prod','blog_dev','blog_prod'];
begin
  if coalesce(to_regclass('public.content_items'),to_regclass('public.content_item_tags'),
     to_regclass('public.vault_categories'),to_regclass('public.vault_entries')) is not null
     or to_regprocedure('private.can_edit_content_item(text)') is not null
  then raise exception 'Stale editorial path'; end if;

  foreach scope in array scopes loop
    writer:='bv_'||replace(scope,'coding_','')||'_writer';
    reader:='bv_'||replace(scope,'coding_','')||'_reader';
    expected:=array['content_items','content_item_tags'];
    if scope like 'coding_vault%' then
      expected:=expected||array['vault_entries','vault_categories']||protected_tables;
    end if;
    if array(select relname::text from pg_class where relnamespace=scope::regnamespace
             and relkind in ('r','p') order by 1) <> array(select unnest(expected) order by 1)
      or exists(select from pg_class where relnamespace=scope::regnamespace
                and relkind in ('r','p') and not relrowsecurity)
      or exists(select from pg_constraint fk join pg_class t on t.oid=fk.conrelid
                join pg_class parent on parent.oid=fk.confrelid
                where fk.contype='f' and t.relnamespace=scope::regnamespace
                and parent.relnamespace<>t.relnamespace and parent.oid not in
                  ('public.app_modules'::regclass,'public.profiles'::regclass))
    then raise exception 'Wrong table, RLS or foreign key in %',scope; end if;

    foreach actor in array array[reader,writer] loop
      if not exists (select from pg_roles where rolname=actor and not rolcanlogin
        and not rolinherit and not rolbypassrls and not rolsuper and not rolcreaterole and not rolcreatedb)
        or not has_schema_privilege(actor,scope,'usage')
        or has_schema_privilege(actor,scope,'create')
        or has_schema_privilege(actor,'private','usage')
        or has_schema_privilege(actor,'website_dev','usage')
        or has_schema_privilege(actor,'website_prod','usage')
        or has_column_privilege(actor,'public.profiles','email','select')
        or has_column_privilege(actor,'public.profiles','authUserId','select')
        or has_table_privilege(actor,'public.profiles','insert,update,delete')
        or has_table_privilege(actor,'public.app_modules','insert,update,delete')
        or pg_has_role('anon',actor,'MEMBER') or pg_has_role('authenticated',actor,'MEMBER')
        or pg_has_role('service_role',actor,'MEMBER')
      then raise exception 'Unexpected access for %',actor; end if;
      foreach other_scope in array scopes loop
        if other_scope<>scope and has_schema_privilege(actor,other_scope,'usage')
        then raise exception 'Cross-scope access for % to %',actor,other_scope; end if;
      end loop;
    end loop;

    for rel,table_name in select oid,relname from pg_class
        where relnamespace=scope::regnamespace and relkind in ('r','p') loop
      if table_name=any(protected_tables) then
        foreach actor in array array[reader,writer,'bv_author_card_reader','supabase_auth_admin'] loop
          if has_table_privilege(actor,rel,'select,insert,update,delete,truncate,trigger,references,maintain')
             or has_any_column_privilege(actor,rel,'select,insert,update,references')
          then raise exception 'Protected knowledge visible to % on %',actor,rel; end if;
        end loop;
      elsif not has_table_privilege(writer,rel,'select') or not has_table_privilege(writer,rel,'insert')
        or not has_table_privilege(writer,rel,'update') or not has_table_privilege(writer,rel,'delete')
        or has_table_privilege(writer,rel,'truncate,trigger,references')
        or not has_any_column_privilege(reader,rel,'select')
        or has_table_privilege(reader,rel,'insert,update,delete,truncate,trigger,references')
        or has_any_column_privilege(reader,rel,'insert,update,references')
      then raise exception 'Unexpected reader/writer grants on %',rel; end if;
      foreach actor in array array['anon','authenticated','service_role'] loop
        if has_schema_privilege(actor,scope,'usage')
           or has_table_privilege(actor,rel,'select,insert,update,delete,truncate,trigger,references,maintain')
           or has_any_column_privilege(actor,rel,'select,insert,update,references')
        then raise exception 'Direct API access for % to %',actor,rel; end if;
      end loop;
    end loop;
    if has_column_privilege(reader,scope||'.content_items','editorContent','select')
      or not has_column_privilege(reader,scope||'.content_items','serializedContent','select')
      or has_column_privilege(reader,scope||'.content_items','createdByProfileId','select')
      or has_column_privilege(reader,scope||'.content_items','updatedByProfileId','select')
    then raise exception 'Internal content visible to %',reader; end if;
  end loop;
end
$checks$;
